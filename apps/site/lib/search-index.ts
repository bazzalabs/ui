import { pageMarkdown } from './markdown'
import { codeNames } from './reference'
import { referencePage } from './reference-data'
import type { Entry } from './search'
import { inOrder, isWritten, type Page } from './source'

/** Markdown as someone reads it: no code blocks, marks or addresses. */
const plain = (markdown: string) =>
  markdown
    .replace(/^```[\s\S]*?^```$/gm, '')
    .replace(/^\|[\s:|-]+\|$/gm, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/^(?:#+|-|\d+\.|>) /gm, '')
    .replace(/\*\*|`/g, '')
    .replace(/\\?\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

interface Section {
  readonly title: string
  /** Its address on the page. */
  readonly hash: string
  /** The section it's in, for a heading inside another one's. */
  readonly inside?: string
  readonly text: string
}

const letters = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * A page's markdown by the headings of its outline, given their addresses.
 * What's before the first one has no title.
 */
function sectionsOf(markdown: string, hashes: readonly string[]): Section[] {
  const sections: (Omit<Section, 'text'> & { lines: string[] })[] = [
    { title: '', hash: '', lines: [] },
  ]
  let isCode = false
  let section: string | undefined
  for (const line of markdown.split('\n')) {
    if (line.startsWith('```')) isCode = !isCode
    const [, marks, title = ''] =
      (!isCode && /^(#{2,4}) (.+)$/.exec(line)) || []
    const hash = hashes[sections.length - 1]
    // Something like a card on the first page has a heading that's in no outline.
    if (!marks || !hash || !letters(hash).startsWith(letters(plain(title)))) {
      sections.at(-1)?.lines.push(line)
      continue
    }
    if (marks.length === 2) section = undefined
    sections.push({ title: plain(title), hash, inside: section, lines: [] })
    if (marks.length === 2) section = plain(title)
  }
  if (sections.length !== hashes.length + 1)
    throw new Error(`The markdown has no ${hashes[sections.length - 1]}`)
  return sections.map(({ lines, ...section }) => ({
    ...section,
    text: plain(lines.join('\n')),
  }))
}

async function entriesOf(
  page: Page,
  title: string,
  above: string[],
): Promise<Entry[]> {
  const { summary } = page.content
  if (!isWritten(page)) {
    const reference = referencePage(page.name.replace('reference/', ''))
    const names = reference ? codeNames(reference, reference.entry) : []
    return [
      { kind: 'page', title, url: page.url, in: above, text: summary },
      ...names.map(({ name, anchor }) => ({
        kind: 'code' as const,
        title: name,
        url: `${page.url}#${anchor}`,
        in: [...above, title],
      })),
    ]
  }
  const { toc } = await page.content.load()
  // Its title and summary are apart from its text.
  const markdown = (await pageMarkdown(page)).split('\n').slice(4).join('\n')
  const [intro, ...sections] = sectionsOf(
    markdown,
    toc.map(({ url }) => url),
  )
  return [
    {
      kind: 'page',
      title,
      url: page.url,
      in: above,
      names: page.content.covers,
      text: `${summary} ${intro?.text}`,
    },
    ...sections.map((section) => ({
      kind: 'section' as const,
      title: section.title,
      url: page.url + section.hash,
      in: [...above, title, ...(section.inside ? [section.inside] : [])],
      text: section.text,
    })),
  ]
}

/** Every page, section, part and prop of the docs, in the sidebar's order. */
export async function searchIndex(): Promise<Entry[]> {
  const pages = inOrder.flatMap(
    ({ layer, entry: { page, label, reference } }) => {
      // The first page has the name of the site.
      const { title } =
        page.name === 'introduction' ? { title: label } : page.content
      const above = layer && layer.page !== page ? [layer.label] : []
      return [
        { page, title, above },
        // Its title is the menu's.
        ...(reference
          ? [{ page: reference, title, above: ['API reference'] }]
          : []),
      ]
    },
  )
  const entries = await Promise.all(
    pages.map(({ page, title, above }) => entriesOf(page, title, above)),
  )
  // A function can be a menu's own and shared, and then its reference has it twice.
  return [
    ...new Map(
      entries.flat().map((entry) => [`${entry.url} ${entry.title}`, entry]),
    ).values(),
  ]
}
