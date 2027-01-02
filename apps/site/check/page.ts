import { slug } from 'github-slugger'
import type { Code, Heading, Nodes, Root, RootContent } from 'mdast'
import type { MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx-jsx'
import { toString as textOf } from 'mdast-util-to-string'
import remarkFrontmatter from 'remark-frontmatter'
import remarkGfm from 'remark-gfm'
import remarkMdx from 'remark-mdx'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'
import { parse as parseYaml, type YAMLParseError } from 'yaml'
import { type Look, menus } from '../lib/menus'
import { type PageMeta, pageComponents, pageMeta } from '../lib/page-format'
import {
  fillerPhrases,
  hashOf,
  otherNames,
  privateNames,
  privateWords,
  salesWords,
} from './words'

const LONGEST_SENTENCE = 30
const HIGHEST_AVERAGE = 15
const MOST_SENTENCES = 4
/** Below this many sentences an average says little. */
const FEWEST_TO_AVERAGE = 10

export interface Problem {
  readonly line: number
  readonly rule: string
  /** What's wrong and how to fix it. */
  readonly message: string
}

interface At {
  readonly line: number
}

export interface CodeBlock extends At {
  readonly lang: string
  readonly meta: string
  readonly value: string
  /** The look it's for, when it's inside `<Styled>` or `<Unstyled>`. */
  readonly only?: Look
}

export interface CheckedPage {
  readonly problems: readonly Problem[]
  readonly meta: PageMeta | undefined
  /** The ids its headings get, which links can point at. */
  readonly anchors: ReadonlySet<string>
  readonly links: readonly (At & { readonly url: string })[]
  readonly examples: readonly (At & { readonly name: string })[]
  /** What its frontmatter says it explains. */
  readonly covers: readonly (At & { readonly name: string })[]
  readonly blocks: readonly CodeBlock[]
  /** Everything it writes as code, in blocks and in sentences. */
  readonly code: string
}

const lookOf: Partial<Record<string, Look>> = {
  Styled: 'styled',
  Unstyled: 'unstyled',
}

type Report = (line: number, rule: string, message: string) => void
type Element = MdxJsxFlowElement | MdxJsxTextElement

const parser = unified()
  .use(remarkParse)
  .use(remarkMdx)
  .use(remarkGfm)
  .use(remarkFrontmatter)

const lineOf = (node: Nodes) => node.position?.start.line ?? 1

/** A node's prose, with each piece of inline code as one word so its punctuation doesn't end a sentence. */
function proseOf(node: Nodes): string {
  if (node.type === 'inlineCode') return 'code'
  if (node.type === 'break') return ' '
  if ('children' in node) return node.children.map(proseOf).join('')
  return textOf(node)
}

export const sentencesOf = (prose: string): string[] =>
  prose
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?]["”')]*) (?=["“'(]*[A-Z0-9]|code\b|bazza\/ui\b)/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => /\w/.test(sentence))

const wordsIn = (sentence: string) =>
  sentence.split(' ').filter((word) => /\w/.test(word)).length

/** Matches the words in a text, wherever its lines break. */
const phrase = (words: string) =>
  new RegExp(`(?<![\\w/-])${words.replaceAll(' ', '\\s+')}(?![\\w-])`, 'gi')

/** Checks a page of `content/docs` against `content/STYLE.md`. What it says about other pages, examples and packages is the caller's to check. */
export function checkPage(source: string): CheckedPage {
  const problems: Problem[] = []
  const report: Report = (line, rule, message) =>
    problems.push({ line, rule, message })
  const lines = source.split('\n')
  const lineWith = (text: string | RegExp) =>
    Math.max(
      lines.findIndex((line) =>
        typeof text === 'string' ? line.includes(text) : text.test(line),
      ),
      0,
    ) + 1

  lines.forEach((text, index) => {
    const found = [
      ...privateNames.flatMap((name) => name.exec(text)?.[0] ?? []),
      ...(text.match(/[a-z]+/gi) ?? []).filter((word) =>
        privateWords.has(hashOf(word)),
      ),
    ]
    for (const name of found)
      report(index + 1, 'private-name', `"${name}" can't be on a public page`)
  })

  const meta = checkMeta()
  const covers = (meta?.covers ?? []).map((name) => ({
    line: lineWith(
      new RegExp(`[\\s["'-]${name.replaceAll('.', '\\.')}(?![\\w.])`),
    ),
    name,
  }))

  let tree: Root
  try {
    tree = parser.parse(source)
  } catch (error) {
    const { line, reason } = error as { line?: number; reason?: string }
    report(line ?? 1, 'mdx', reason ?? String(error))
    tree = { type: 'root', children: [] }
  }
  const links: { line: number; url: string }[] = []
  const blocks: CodeBlock[] = []
  const inline: string[] = []
  const lookParts: { look: Look; end: number }[] = []
  visit(tree, (node) => {
    const look =
      node.type === 'mdxJsxFlowElement' && node.name && lookOf[node.name]
    if (look) lookParts.push({ look, end: node.position?.end.line ?? 0 })
    if (node.type === 'link' || node.type === 'definition')
      links.push({ line: lineOf(node), url: node.url })
    if (node.type === 'inlineCode') inline.push(node.value)
    if (node.type === 'code')
      blocks.push({
        lang: node.lang ?? '',
        meta: node.meta ?? '',
        line: lineOf(node),
        value: node.value,
        // They come in the order of the page, and aren't in each other.
        only: lookParts.findLast(({ end }) => lineOf(node) < end)?.look,
      })
  })

  const anchors = checkHeadings(tree, meta, report)
  checkCode(tree, report)
  const examples = checkElements(tree, report)
  const prose = [
    ...(meta
      ? [
          { line: lineWith(/^title:/), text: meta.title },
          { line: lineWith(/^summary:/), text: meta.summary },
        ]
      : []),
    ...examples.map(({ line, summary }) => ({ line, text: summary })),
  ]
  checkSentences(tree, prose, report)
  checkWords(tree, prose, report)

  return {
    problems: problems.sort((a, b) => a.line - b.line),
    meta,
    anchors,
    links,
    examples,
    covers,
    blocks,
    code: [...inline, ...blocks.map(({ value }) => value)].join('\n'),
  }

  function checkMeta(): PageMeta | undefined {
    const [, frontmatter = ''] =
      /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(source) ?? []
    let written: unknown
    try {
      written = parseYaml(frontmatter) ?? {}
    } catch (error) {
      const { message, linePos } = error as YAMLParseError
      report((linePos?.[0].line ?? 0) + 1, 'frontmatter', message)
      return
    }
    const parsed = pageMeta.safeParse(written)
    if (parsed.success) return parsed.data
    for (const { path, message } of parsed.error.issues) {
      const field = String(path[0] ?? '')
      report(
        field ? lineWith(new RegExp(`^${field}:`)) : 1,
        'frontmatter',
        `${path.join('.') || 'page'}: ${message}`,
      )
    }
  }
}

function checkHeadings(tree: Root, meta: PageMeta | undefined, report: Report) {
  const anchors = new Set<string>()
  visit(tree, 'heading', (heading: Heading, _, parent) => {
    // A page put together from others says some of its addresses itself.
    const [, words = '', id] =
      /^(.*?)(?: \[#([\w-]+)\])?$/.exec(textOf(heading)) ?? []
    const anchor = id ?? slug(words)
    if (anchors.has(anchor))
      report(
        lineOf(heading),
        'heading',
        "Two headings share this name, so links can't tell them apart. Rename one",
      )
    anchors.add(anchor)
    if (heading.depth === 1 || heading.depth > 3)
      report(
        lineOf(heading),
        'heading',
        "Use ## and ### only; the title is the page's # heading",
      )
    if (parent?.type !== 'root')
      report(
        lineOf(heading),
        'heading',
        'Put the heading outside <Styled>, <Unstyled> or <Tab>, or it stays in the outline when its text is hidden',
      )
  })
  if (meta?.kind === 'tutorial') checkNext(tree, report)
  return anchors
}

function checkNext(tree: Root, report: Report) {
  const at = tree.children.findLastIndex(
    (node) => node.type === 'heading' && node.depth === 2,
  )
  const heading = tree.children[at]
  if (!heading || textOf(heading) !== 'Next') {
    report(
      heading ? lineOf(heading) : 1,
      'tutorial',
      'End a tutorial with "## Next", linking what to read after it',
    )
    return
  }
  const items: Nodes[] = tree.children
    .slice(at + 1)
    .flatMap((node): Nodes[] => (node.type === 'list' ? node.children : [node]))
  const isLinkWithReason = (item: Nodes) => {
    let linked = ''
    visit(item, 'link', (link) => {
      linked += textOf(link)
    })
    return linked !== '' && wordsIn(textOf(item)) > wordsIn(linked)
  }
  const bare = items.find((item) => !isLinkWithReason(item))
  if (items.length === 0 || bare)
    report(
      lineOf(bare ?? heading),
      'tutorial',
      'Under "## Next", give each link and a reason to follow it',
    )
}

/** What may stand right before a block of code: words, also in `<Styled>`. */
const isWords = (node: RootContent | undefined): boolean =>
  node?.type === 'paragraph' ||
  node?.type === 'list' ||
  node?.type === 'blockquote' ||
  (node?.type === 'mdxJsxFlowElement' &&
    /^(?:Uns|S)tyled$/.test(node.name ?? '') &&
    isWords(node.children.at(-1)))

function checkCode(tree: Root, report: Report) {
  visit(tree, 'code', (code: Code, index, parent) => {
    // The check compiles, and the switch of looks changes, only the two short ones.
    if (/^(?:typescript|javascript|jsx?|mts|cts)$/.test(code.lang ?? ''))
      report(
        lineOf(code),
        'code-language',
        'Write the sample as ```ts or ```tsx, so it gets compiled',
      )
    if (
      /^tsx?$/.test(code.lang ?? '') &&
      !/\btitle="[^"]+"/.test(code.meta ?? '')
    )
      report(
        lineOf(code),
        'code-title',
        'Name the file: ```tsx title="src/sort-menu.tsx"',
      )
    if (!isWords(parent?.children[(index ?? 0) - 1] as RootContent | undefined))
      report(
        lineOf(code),
        'code-intro',
        'Say what the code does in a sentence before it',
      )
  })
}

/** The value of an element's attribute, when it's written as a string. */
const attribute = (element: Element, name: string) => {
  const found = element.attributes.find(
    (attribute) =>
      attribute.type === 'mdxJsxAttribute' && attribute.name === name,
  )
  return typeof found?.value === 'string' ? found.value : ''
}

/** Whether an element holds only tabs, two or more, that a reader can tell apart. */
function holdsTabs({ children }: Element) {
  const names = children.map((child) =>
    child.type === 'mdxJsxFlowElement' && child.name === 'Tab'
      ? attribute(child, 'name')
      : '',
  )
  return names.length > 1 && !names.includes('') && isUnique(names)
}
const isUnique = (names: readonly string[]) =>
  new Set(names).size === names.length

/** Checks the page's elements, and says which examples it has. */
function checkElements(tree: Root, report: Report) {
  const examples: { line: number; name: string; summary: string }[] = []
  visit(tree, (node, _, parent) => {
    if (
      node.type === 'mdxjsEsm' ||
      node.type === 'mdxFlowExpression' ||
      node.type === 'mdxTextExpression'
    )
      report(
        lineOf(node),
        'component',
        'A page is text, code and its components: no import, export or {…}. Write a literal { as \\{',
      )
    if (node.type !== 'mdxJsxFlowElement' && node.type !== 'mdxJsxTextElement')
      return
    const line = lineOf(node)
    const { name } = node
    if (name !== 'kbd' && !pageComponents.some((known) => known === name))
      report(
        line,
        'component',
        `There's no <${name ?? ''}> for pages. Use markdown, <kbd>, or ${pageComponents.map((known) => `<${known}>`).join(', ')}`,
      )
    if (name === 'Install' && !menus.some((m) => m === attribute(node, 'menu')))
      report(
        line,
        'install',
        `Name the menu to install: <Install menu="dropdown-menu" />. The menus are ${menus.join(', ')}`,
      )
    if (name === 'Tabs' && !holdsTabs(node))
      report(
        line,
        'tabs',
        'Give it two or more tabs and nothing else. Each has a name of its own, <Tab name="Default">, and its text on other lines than its tags',
      )
    if (
      name === 'Tab' &&
      !(parent?.type === 'mdxJsxFlowElement' && parent.name === 'Tabs')
    )
      report(line, 'tabs', 'Put a <Tab> in <Tabs>')
    if (name === 'Example') {
      const example = {
        line,
        name: attribute(node, 'name'),
        summary: attribute(node, 'summary'),
      }
      if (!example.name || !example.summary)
        report(
          line,
          'example',
          'Give it a name and a summary, which stands in for it in markdown: <Example name="dropdown-menu/basic" summary="…" />',
        )
      if (example.name) examples.push(example)
    }
  })
  return examples
}

interface Prose extends At {
  readonly text: string
}

function checkSentences(tree: Root, more: readonly Prose[], report: Report) {
  const paragraphs: Prose[] = []
  visit(tree, 'paragraph', (paragraph) => {
    paragraphs.push({ line: lineOf(paragraph), text: proseOf(paragraph) })
  })
  for (const { line, text } of [...more, ...paragraphs]) {
    const sentences = sentencesOf(text)
    if (sentences.length > MOST_SENTENCES)
      report(
        line,
        'long-paragraph',
        `${sentences.length} sentences in a paragraph; ${MOST_SENTENCES} is the most. Split it`,
      )
    for (const sentence of sentences) {
      const words = wordsIn(sentence)
      if (words > LONGEST_SENTENCE)
        report(
          line,
          'long-sentence',
          `${words} words; ${LONGEST_SENTENCE} is the most. Split "${sentence.slice(0, 50)}…"`,
        )
    }
  }
  const lengths = paragraphs.flatMap(({ text }) =>
    sentencesOf(text).map(wordsIn),
  )
  const average =
    lengths.reduce((sum, length) => sum + length, 0) / lengths.length
  if (lengths.length >= FEWEST_TO_AVERAGE && average > HIGHEST_AVERAGE)
    report(
      1,
      'average-sentence',
      `Sentences average ${average.toFixed(1)} words; keep it to ${HIGHEST_AVERAGE} and aim for 11`,
    )
}

/** What prose must not say. */
const wordRules: [RegExp, rule: string, message: (found: string) => string][] =
  [
    [/—/g, 'em-dash', () => 'Use a full stop, a comma or a colon'],
    ...salesWords.map((word): (typeof wordRules)[number] => [
      phrase(word),
      'sales-word',
      () => `Cut "${word}", or say what it does`,
    ]),
    ...fillerPhrases.map((filler): (typeof wordRules)[number] => [
      phrase(filler),
      'filler',
      () => `Cut "${filler}" and say the point`,
    ]),
    ...Object.entries(otherNames).map(
      ([other, name]): (typeof wordRules)[number] => [
        phrase(`${other}s?`),
        'term',
        () => `Say "${name}", not "${other}"`,
      ],
    ),
    [
      /\b(?!bazza\/ui\b)bazza[/ ]ui\b/gi,
      'product-name',
      (found) => `Say "bazza/ui", not "${found}"`,
    ],
  ]

function checkWords(tree: Root, more: readonly Prose[], report: Report) {
  const prose = [...more]
  visit(tree, 'text', (node) => {
    prose.push({ line: lineOf(node), text: node.value })
  })
  for (const { line, text } of prose)
    for (const [pattern, rule, message] of wordRules)
      for (const { 0: found, index } of text.matchAll(pattern))
        report(
          line + text.slice(0, index).split('\n').length - 1,
          rule,
          message(found),
        )
}
