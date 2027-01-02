import type { List, Row, Section } from './reference'
import { introOf, type ReferencePage } from './reference-data'

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()
function code(text: string | undefined) {
  if (!text) return ''
  return text.includes('`')
    ? `\`\` ${oneLine(text)} \`\``
    : `\`${oneLine(text)}\``
}

/** A type that's over several lines, on one. */
const typeOnOneLine = (type: string) =>
  oneLine(type).replace(/(?<=[([<]) |,? (?=[)\]>])/g, '')
const type = ({ type }: Row) => code(type && typeOnOneLine(type))

const table = (head: readonly string[], rows: readonly string[][]) => {
  const line = (cells: readonly string[]) =>
    `| ${cells.map((cell) => cell.replaceAll('|', '\\|')).join(' | ')} |`
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n')
}

const sentence = (parts: readonly (string | false | undefined)[]) =>
  parts.filter(Boolean).join(' ')

function listTable({ title, rows }: List): string {
  const takes = ![
    'State',
    'Data attributes',
    'CSS variables',
    'Returns',
  ].includes(title ?? '')
  return takes
    ? table(
        ['Name', 'Type', 'Default', 'Description'],
        rows.map((row) => [
          code(row.name),
          type(row),
          row.required ? 'Required' : code(row.default),
          oneLine(row.description ?? ''),
        ]),
      )
    : table(
        ['Name', 'Type', 'Description'],
        rows.map((row) => [
          code(row.name),
          type(row),
          oneLine(row.description ?? ''),
        ]),
      )
}

/** A function, constant or type, with its whole type as code. */
const row = (one: Row) =>
  [
    `### ${one.name}`,
    sentence([
      one.internal && 'Not exported.',
      one.aliases && `Also exported as ${one.aliases.map(code).join(', ')}.`,
    ]),
    one.description,
    one.type && `\`\`\`ts\n${one.type}\n\`\`\``,
    one.parameters
      ?.map(({ name, description }) => `- ${code(name)}: ${description}`)
      .join('\n'),
    one.returns && `Returns ${one.returns}`,
  ]
    .filter(Boolean)
    .join('\n\n')

function section({ name, description, part, lists }: Section): string {
  return [
    `## ${name}`,
    part?.element && `Renders \`<${part.element}>\`.`,
    description,
    ...lists.map((list) =>
      list.title
        ? `### ${list.title}\n\n${listTable(list)}`
        : list.rows.map(row).join('\n\n'),
    ),
    part &&
      part.shared.length > 0 &&
      `Also takes ${part.shared.map(code).join(', ')}${part.native ? ` and the props of ${part.element ? code(`<${part.element}>`) : 'its element'}` : ''}.`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** The whole of a page, with nothing left to open. */
export const referenceMarkdown = (page: ReferencePage) =>
  [...introOf(page), ...page.sections.map(section)].join('\n\n')
