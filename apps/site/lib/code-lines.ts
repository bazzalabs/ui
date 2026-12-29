import type { Element, ElementContent } from 'hast'
import { type Look, toUnstyled } from './menus'

/** The mark `remarkLooks` leaves on code that shows a different import in each look. */
export const IN_BOTH_LOOKS = 'in-both-looks'

const span = (
  properties: Element['properties'],
  children: ElementContent[],
): Element => ({ type: 'element', tagName: 'span', properties, children })

/** Changes the text in an element. */
const withText = (
  node: ElementContent,
  change: (text: string) => string,
): ElementContent => {
  if (node.type === 'text') return { ...node, value: change(node.value) }
  if (node.type !== 'element') return node
  return {
    ...node,
    children: node.children.map((child) => withText(child, change)),
  }
}

const isLine = (node: ElementContent): node is Element =>
  node.type === 'element' && node.properties.class === 'line'

/** Highlighted code as its lines, each with the break after it. */
function linesOf(code: Element): ElementContent[][] {
  const lines: ElementContent[][] = []
  for (const node of code.children)
    if (isLine(node)) lines.push([node])
    else lines.at(-1)?.push(node)
  return lines
}

const only = (look: Look, line: ElementContent[]) =>
  span({ 'data-only': look }, line)

/** Gives each line that imports a styled menu one that imports the unstyled menu, and marks both. */
export function importInBothLooks(code: Element) {
  code.children = linesOf(code).flatMap((line) => {
    const unstyled = line.map((node) => withText(node, toUnstyled))
    return JSON.stringify(unstyled) === JSON.stringify(line)
      ? line
      : [only('styled', line), only('unstyled', unstyled)]
  })
}

/** Takes the `// focus-start` and `// focus-end` lines out of an example's file, and says which lines they were around. */
export function readFocus(source: string) {
  const lines: string[] = []
  const focused = new Set<number>()
  let inFocus = false
  for (const line of source.split('\n')) {
    const [, mark] =
      /^\s*(?:\/\/|\{\/\*) focus-(start|end)(?: \*\/\})?$/.exec(line) ?? []
    if (mark) inFocus = mark === 'start'
    else {
      if (inFocus) focused.add(lines.length)
      lines.push(line)
    }
  }
  return { code: lines.join('\n'), focused }
}

const textOf = (node: ElementContent): string =>
  node.type === 'text'
    ? node.value
    : node.type === 'element'
      ? node.children.map(textOf).join('')
      : ''

/**
 * Marks up code so `site.css` can fold it to its focused lines: `code-rest` are
 * the others, `code-indent` what the focused ones have in common before them,
 * and `code-gap` stands for lines between two that are focused.
 */
export function foldable(code: Element, focused: ReadonlySet<number>) {
  const lines = linesOf(code)
  const indents = lines.flatMap((line, index) => {
    const text = line.map(textOf).join('')
    return focused.has(index) && text.trim() ? [text.search(/\S/)] : []
  })
  const indent = Math.min(...indents)
  const isFirst = (index: number) => index === Math.min(...focused)
  code.children = lines.flatMap((line, index) => {
    if (!focused.has(index)) return [span({ class: 'code-rest' }, line)]
    const gap = !focused.has(index - 1) && !isFirst(index)
    return [
      ...(gap
        ? [span({ class: 'code-gap' }, [{ type: 'text', value: '…\n' }])]
        : []),
      ...line.map((node) => indented(node, indent)),
    ]
  })
}

/** Puts a line's first spaces in an element of their own. */
function indented(line: ElementContent, indent: number): ElementContent {
  if (!isLine(line) || indent === 0) return line
  let left = indent
  const cut = (node: ElementContent): ElementContent[] => {
    if (left === 0) return [node]
    if (node.type === 'element')
      return [{ ...node, children: node.children.flatMap(cut) }]
    if (node.type !== 'text') return [node]
    const spaces = node.value.slice(0, left)
    left -= spaces.length
    return [
      span({ class: 'code-indent' }, [{ type: 'text', value: spaces }]),
      { ...node, value: node.value.slice(spaces.length) },
    ]
  }
  return { ...line, children: line.children.flatMap(cut) }
}
