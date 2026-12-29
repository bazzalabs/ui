import { inSidebar } from './chosen-menu'
import { type Change, edited, readEdits } from './edits'
import { has } from './menu-api'
import { type Menu, menuNames, menus } from './menus'
import { renamed, retellSample } from './retell-sample'
import { either } from './words'

/**
 * What a guide says for each menu, in `content/menus`. The lines of a file:
 *
 *     ! select, combobox | deep search | What to do in them instead.
 *     = suggestion-menu | What the guide is for, in that menu.
 *     ? add-a-shortcut | Item.shortcut | shortcuts
 *     @ select, combobox
 *     - A line of the page, or a piece of it.
 *     + What it says instead.
 *
 * - `!` names menus the guide isn't for, and what they have none of.
 * - `=` gives it another summary for some menus.
 * - `?` is a section, the parts and props it needs, and what to call it. A
 *   fourth piece names the menus it counts for, when that's not all.
 * - Changes, as in `readEdits`, are for the menus of the `@` above them. In
 *   those, `$Menu` is the name of the menu.
 */
export interface MenuEdits {
  /** What a menu has none of, for those the guide isn't for. */
  readonly absent: ReadonlyMap<Menu, Absent>
  readonly summaries: ReadonlyMap<Menu, string>
  readonly sections: readonly Section[]
  readonly changes: readonly (readonly [readonly Menu[], readonly Change[]])[]
}

interface Absent {
  readonly noun: string
  /** What to do in it instead. */
  readonly instead?: string
}

interface Section {
  readonly anchor: string
  readonly needs: readonly string[]
  readonly noun: string
  readonly menus: readonly Menu[]
}

const listed = (text: string) => text.split(',').map((name) => name.trim())

/** The menus a list names. */
function menusIn(list: string): Menu[] {
  const named = listed(list)
  const unknown = named.find((name) => !menus.some((menu) => menu === name))
  if (unknown !== undefined) throw new Error(`There's no menu "${unknown}"`)
  return menus.filter((menu) => named.includes(menu))
}

export function readMenuEdits(text: string): MenuEdits {
  const absent = new Map<Menu, Absent>()
  const summaries = new Map<Menu, string>()
  const sections: Section[] = []
  const blocks: { menus: readonly Menu[]; lines: string[] }[] = []
  for (const line of text.split('\n')) {
    const mark = line[0]
    const [first = '', second = '', third, only] = line
      .slice(2)
      .split(' | ')
      .map((piece) => piece.trim())
    if (mark === '!')
      for (const menu of menusIn(first))
        absent.set(menu, { noun: second, instead: third })
    else if (mark === '=')
      for (const menu of menusIn(first)) summaries.set(menu, second)
    else if (mark === '?')
      sections.push({
        anchor: first,
        needs: listed(second),
        noun: third ?? '',
        menus: only ? menusIn(only) : menus,
      })
    else if (mark === '@') blocks.push({ menus: menusIn(first), lines: [] })
    else if (line && !blocks.length) throw new Error(`For which menus? ${line}`)
    else blocks.at(-1)?.lines.push(line)
  }
  return {
    absent,
    summaries,
    sections,
    changes: blocks.map(({ menus, lines }) => [
      menus,
      readEdits(lines.join('\n')),
    ]),
  }
}

/** The changes of a page that are for one menu. */
export const changesFor = (menu: Menu, { changes }: MenuEdits): Change[] =>
  changes
    .filter(([menus]) => menus.includes(menu))
    .flatMap(([, changes]) => changes)
    .map(({ from, until, to }) => ({
      from: from.replaceAll('$Menu', menuNames[menu]),
      until,
      to: to.replaceAll('$Menu', menuNames[menu]),
    }))

/** The address of a heading, for the plain headings our pages have. */
const anchorOf = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s/g, '-')

/** A page's text before its first heading, and then each section with its heading. */
export function sectionsOf(text: string) {
  const parts: string[] = ['']
  let inCode = false
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) inCode = !inCode
    if (line.startsWith('## ') && !inCode) parts.push('')
    parts[parts.length - 1] += `${line}\n`
  }
  return parts.map((text) => {
    const [, heading] = /^## (.+)/.exec(text) ?? []
    return { anchor: heading && anchorOf(heading), heading, text }
  })
}

type Sections = ReturnType<typeof sectionsOf>

/** For each section of a changed page, the addresses that led to that place before and aren't there any more. */
function anchorsLost(before: Sections, now: Sections): string[][] {
  const kept = new Set(now.map(({ anchor }) => anchor))
  let at = 0
  return now.map((_, index) => {
    // Everything up to the next section that's in both.
    const next = now
      .slice(index)
      .find(({ anchor }) =>
        before.slice(at).some((section) => section.anchor === anchor),
      )
    const end = next
      ? before.findIndex(({ anchor }) => anchor === next.anchor)
      : before.length
    const lost = before
      .slice(at, end)
      .flatMap(({ anchor }) => (anchor && !kept.has(anchor) ? [anchor] : []))
    at = Math.max(at, end)
    return lost
  })
}

const fences = /(^```\w+.*\n)([\s\S]*?)(^```$)/gm

interface Options {
  readonly menu: Menu
  readonly edits: MenuEdits
  /** Where a section of the guide is, told for another menu. */
  readonly urlFor: (menu: Menu, anchor: string) => string
  /** Whether a menu has an example of its own: `rows`. */
  readonly hasExample: (menu: Menu, name: string) => boolean
}

/** Tells a page for one menu: its text, its samples and its examples. */
export function retell(
  source: string,
  { menu, edits, urlFor, hasExample }: Options,
): string {
  const name = menuNames[menu]
  const text = edited(source, changesFor(menu, edits))

  const missing: Section[] = []
  const sections = sectionsOf(text)
  const oldAnchors = anchorsLost(sectionsOf(source), sections)
  const told = sections.map((part, index) => {
    const section = edits.sections.find(
      ({ anchor, menus }) => anchor === part.anchor && menus.includes(menu),
    )
    if (section && !section.needs.every((need) => has(menu, need))) {
      missing.push(section)
      return ''
    }
    // A heading that says something else here still answers to its first address.
    const old = oldAnchors[index]?.map((id) => `<span id="${id}" />`) ?? []
    return [old.join(''), tell(part.text)].filter(Boolean).join('\n\n')
  })
  if (missing.length > 0) told.push(notHere())
  return told.join('').replace(/\n{3,}/g, '\n\n')

  /** The end of a page without what its menu lacks: what that was, and where to read it. */
  function notHere() {
    const nouns = [...new Set(missing.map(({ noun }) => noun))]
    const links = nouns.map((noun) => {
      const [first, ...others] = missing.filter(
        (section) => section.noun === noun,
      )
      const { anchor = '', needs = [] } = first ?? {}
      const other =
        inSidebar.find((menu) => needs.every((need) => has(menu, need))) ??
        'dropdown-menu'
      // Links to any of the sections still lead to where they'd be.
      const places = others.map(({ anchor }) => `<span id="${anchor}" />`)
      return `${places.join('')}<span id="${anchor}">[${noun}](${urlFor(other, anchor)})</span>`
    })
    return `\n## Not in ${name}\n\n${name} has no ${either(links)}. ${links.length > 1 ? 'Each link leads' : 'The link leads'} to a menu that does.\n`
  }

  function tell(text: string) {
    let done = ''
    let at = 0
    for (const { 0: block, 1: open = '', 2: code = '', 3: close, index } of [
      ...text.matchAll(fences),
    ]) {
      const sample = retellSample(code, menu)
      if ('lacks' in sample)
        throw new Error(
          `${name} has no ${sample.lacks}. Change this for it, or name the section in a ? line: ${block}`,
        )
      done += prose(text.slice(at, index)) + open + sample.code + close
      at = index + block.length
    }
    return done + prose(text.slice(at))
  }

  /** The names in sentences and tables, and the menu's own examples. */
  function prose(text: string) {
    return renamed(text, 'dropdown-menu', menu)
      .replaceAll('/docs/reference/dropdown-menu', `/docs/reference/${menu}`)
      .replace(/<Example name="dropdown-menu\/([\w-]+)"/g, (_, example) => {
        if (!hasExample(menu, example))
          throw new Error(`There's no example ${menu}/${example}`)
        return `<Example name="${menu}/${example}"`
      })
  }
}

const PLACE = /<span id="([^"]+)"(?: \/>|>(.*?)<\/span>)/g

/** The text without the places `retell` marks for links to what a menu hasn't got, and those places. */
export const withoutPlaces = (text: string) => ({
  text: text.replace(PLACE, (_, _id, inside = '') => inside),
  places: [...text.matchAll(PLACE)].map(([, id = '']) => id),
})
