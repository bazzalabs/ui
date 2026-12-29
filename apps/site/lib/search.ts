/** Something the search can find. */
export interface Entry {
  /** A page, a section of one, or a part, prop or function in the reference. */
  readonly kind: 'page' | 'section' | 'code'
  readonly title: string
  readonly url: string
  /** What it's in, from the outside in. */
  readonly in: readonly string[]
  /** The parts and props it explains. */
  readonly names?: readonly string[]
  readonly text?: string
}

/** What people type for something that has another name here. */
const alsoCalled = new Map(
  Object.entries({
    autocomplete: 'combobox',
    async: 'load',
    i18n: 'language',
    keybinding: 'hotkey',
    locale: 'language',
    modal: 'dialog',
    multiselect: 'several',
    multiple: 'several',
    multi: 'several',
    position: 'placement',
    rtl: 'left',
    theme: 'style',
    theming: 'style',
    typeahead: 'suggestion',
  }),
)

/** Words that say nothing about what someone's after. */
const small = new Set(
  'a an and are can do does for from how i in is it its me my of on or that the them they this to use what when with you your'.split(
    ' ',
  ),
)

const split = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}@]+/u)
    .filter(Boolean)

/** A word without its ending, so “submenus” finds “submenu” and “styling” finds “style”. */
const stem = (word: string) => word.replace(/(?<=.{3})(?:ing|es|ed|e|s)$/, '')

/** The words to look for. The small ones count only when there's nothing else. */
export function wordsIn(query: string): string[] {
  const words = split(query)
  const said = words.filter((word) => !small.has(word))
  return said.length > 0 ? said : words
}

interface Prepared {
  readonly entry: Entry
  /** Its title as one word, so “DropdownMenu” is the page Dropdown Menu. */
  readonly name: string
  readonly title: readonly string[]
  /** The words inside those of a code name. */
  readonly parts: readonly string[]
  readonly names: readonly string[]
  readonly above: readonly string[]
  readonly text: readonly string[]
}

const asOne = (text: string) => split(text).join('')

/** The words a code name is made of: “open” and “change” in `onOpenChange`. */
const partsOf = (name: string) =>
  split(name.replace(/([a-z])(?=[A-Z])/g, '$1 '))

export type Index = readonly Prepared[]

export const prepare = (entries: readonly Entry[]): Index =>
  entries.map((entry) => ({
    entry,
    name: asOne(entry.title),
    title: split(entry.title),
    parts: entry.kind === 'code' ? partsOf(entry.title) : [],
    names: [
      ...new Set(
        entry.names?.flatMap((name) => [...split(name), ...partsOf(name)]),
      ),
    ],
    above: split(entry.in.join(' ')),
    text: [...new Set(split(entry.text ?? ''))],
  }))

/** How close a word is to the best of these, from 0 to 1. */
function closeness(word: string, words: readonly string[]) {
  const short = stem(word)
  let best = 0
  for (const other of words) {
    if (other === word) return 1
    // “theme” isn't “them”.
    if (small.has(other)) continue
    if (other.startsWith(word)) best = Math.max(best, 0.8)
    else if (stem(other) === short) best = Math.max(best, 0.7)
    else if (word.length > 2 && other.includes(word)) best = Math.max(best, 0.3)
  }
  return best
}

/** What the reference has of a name at most, so the guides that explain it stay in reach. */
const MOST_CODE = 8

const looksLikeCode = (query: string) => /[a-z][A-Z]|\w\.\w/.test(query)

/** How well an entry answers the words, or 0 when it doesn't. */
function score(
  { entry, name, title, parts, names, above, text }: Prepared,
  words: readonly string[],
  query: string,
) {
  // More than anything below can add up to.
  if (name === asOne(query)) return 20
  let total = 0
  let found = 0
  let inTitle = 0
  let isOnlyAbove = true
  for (const word of words) {
    const other = alsoCalled.get(word)
    const fits = (list: readonly string[]) =>
      Math.max(closeness(word, list), other ? closeness(other, list) * 0.9 : 0)
    const own = [
      Math.max(10 * fits(title), 7 * fits(parts)),
      4 * fits(names),
      2 * fits(text),
    ]
    const best = Math.max(...own, 3 * fits(above))
    if (best > 0) found++
    if ((own[0] ?? 0) >= 6) inTitle++
    if (own.some((part) => part > 0)) isOnlyAbove = false
    total += best
  }
  // Without one of the words, it still has to be about the rest.
  const isEnough =
    found === words.length || (found > words.length / 2 - 1 && inTitle > 0)
  if (!isEnough || isOnlyAbove) return 0
  let points = total / words.length
  if (found < words.length) points /= 2
  const isAbout = inTitle === words.length
  if (isAbout && title.length === words.length) points += 3
  // “Submenus” before “Change when a submenu opens”, for “submenu”.
  else if (isAbout && entry.kind !== 'code') points += 3 / title.length
  if (entry.kind === 'page') points += isAbout ? 3 : 0.5
  // A guide says how. The reference is for who types a name from code.
  if (entry.kind === 'code') points += looksLikeCode(query) ? 3 : -5
  return points
}

/** What matches, the best first. */
export function search(index: Index, query: string, most = 24): Entry[] {
  const words = wordsIn(query)
  if (words.length === 0) return []
  const found = index
    .map((prepared, at) => ({
      entry: prepared.entry,
      points: score(prepared, words, query),
      at,
    }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || a.at - b.at)
  const enough = (found[0]?.points ?? 0) * 0.15
  const seen = new Set<string>()
  let code = 0
  return found
    .filter(({ entry: { kind, title, in: above }, points }) => {
      const name = [...above, title].join('/')
      if (points < enough || seen.has(name)) return false
      seen.add(name)
      return kind !== 'code' || ++code <= MOST_CODE
    })
    .slice(0, most)
    .map(({ entry }) => entry)
}

export interface Piece {
  readonly text: string
  readonly isMatch: boolean
}

/** A text in pieces, to mark the ones that match the words of a search. */
export function marked(text: string, words: readonly string[]): Piece[] {
  const looked = words
    .toSorted((a, b) => b.length - a.length)
    // “theme” marks the start of “theming”, and leaves “them” alone.
    .flatMap((word) => [
      word,
      stem(word) + (/es?$/.test(word) ? '(?=\\p{L})' : ''),
    ])
  if (looked.length === 0) return [{ text, isMatch: false }]
  // From the start of a word, or of a part of a name such as `onOpenChange`.
  return text
    .split(new RegExp(`(?<![\\p{L}\\p{N}])(${looked.join('|')})`, 'giu'))
    .map((piece, at) => ({ text: piece, isMatch: at % 2 === 1 }))
    .filter(({ text }) => text !== '')
}

/** The bit of an entry's text around the first word that matches, or none when its title has them all. */
export function excerpt({ title, text = '' }: Entry, words: readonly string[]) {
  const has = (piece: string) => marked(piece, words).some((p) => p.isMatch)
  const missing = words.filter(
    (word) => !marked(title, [word]).some((piece) => piece.isMatch),
  )
  if (missing.length === 0 || !has(text)) return
  const [before] = marked(text, missing)
  const at = before && !before.isMatch ? before.text.length : 0
  if (at === text.length) return
  const from = at < 40 ? 0 : text.indexOf(' ', at - 40) + 1
  return `${from > 0 ? '…' : ''}${text.slice(from, from + 140)}`
}
