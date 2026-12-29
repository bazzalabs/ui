/**
 * What a version changes in a page, as text:
 *
 *     - A line of the page, or a piece of it.
 *     + What it says instead.
 *
 * With `-` lines and no `+`, the text goes. `~` between two `-` lines is
 * everything from the first to the second.
 */
export interface Change {
  readonly from: string
  /** The end of what goes, when that's further on. */
  readonly until?: string
  readonly to: string
}

export function readEdits(text: string): Change[] {
  const changes: { from: string[]; until?: string[]; to: string[] }[] = []
  let previous = ''
  for (const line of text.split('\n')) {
    const mark = line[0] ?? ''
    const rest = line.slice(2)
    const change = changes.at(-1)
    if (mark === '-' && previous === '~') change?.until?.push(rest)
    else if (mark === '-' && previous === '-')
      (change?.until ?? change?.from)?.push(rest)
    else if (mark === '-') changes.push({ from: [rest], to: [] })
    else if (mark === '~' && change) change.until = []
    else if (mark === '+') change?.to.push(rest)
    else if (line) throw new Error(`Not a change: ${line}`)
    previous = mark
  }
  return changes.map(({ from, until, to }) => ({
    from: from.join('\n'),
    until: until?.join('\n'),
    to: to.join('\n'),
  }))
}

/** Makes a change in a page, which has to have its text once. */
function change(text: string, { from, until, to }: Change): string {
  const at = text.indexOf(from)
  const end = until ? text.indexOf(until, at + from.length) : at
  if (at < 0 || end < 0 || text.indexOf(from, at + 1) >= 0)
    throw new Error(`The page doesn't have this once: ${from}`)
  const after = end + (until ?? from).length
  // A line that goes takes its break with it, or a table would end there.
  const isLine = !to && /^\n?$/.test(text[at - 1] ?? '') && text[after] === '\n'
  return text.slice(0, at) + to + text.slice(isLine ? after + 1 : after)
}

/** A page with changes made in it. */
export const edited = (text: string, edits: readonly Change[]) =>
  edits.reduce(change, text)
