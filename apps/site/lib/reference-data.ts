import data from '../.types/reference.json'
import { anatomyOf, type Branch, flat } from './anatomy'
import {
  anchorsOf,
  codeNames,
  type Entry,
  type EntryPage,
  entries,
  type Reference,
  rowId,
  type Section,
  sectionId,
} from './reference'

const reference = data as Reference

export interface ReferencePage extends EntryPage {
  readonly tree: readonly Branch[]
  /** Its parts in the order of the tree, then the rest. */
  readonly sections: readonly Section[]
  readonly entry: Entry
}

const inOrder = (page: EntryPage): ReferencePage => {
  const entry = reference[page.name] ?? { parts: [], rest: [] }
  const byName = new Map(entry.parts.map((part) => [part.name, part]))
  const tree = anatomyOf(page.name, (name) => byName.has(name))
  const parts = flat(tree).flatMap((name) => byName.get(name) ?? [])
  return { ...page, tree, sections: [...parts, ...entry.rest], entry }
}

const pages = new Map(entries.map((page) => [page.name, inOrder(page)]))
const anchors = new Map(
  [...pages].map(([name, { sections }]) => [
    name,
    new Set(anchorsOf(sections)),
  ]),
)

export const referencePage = (name: string) => pages.get(name)

/** What a page says before its parts, as markdown. */
export const introOf = ({ menu, namespace, imports }: EntryPage): string[] => [
  ...(menu
    ? [
        'These are the parts of the unstyled menu. A styled one has the same parts, with nearly the same props. [Styling](/docs/menus/styling) says where they differ.',
        "`className`, `style` and `render` can each be a function that gets the part's state.",
      ]
    : []),
  namespace
    ? `Import it with \`import { ${namespace} } from '${imports[0]}'\`.`
    : `Import what you need from \`${imports[0]}\`.`,
]

const url = (page: string, anchor: string) =>
  `/docs/reference/${page}#${anchor}`

/** What other pages may link to, by the name in a page's address. */
export const referenceAnchors: ReadonlyMap<
  string,
  ReadonlySet<string>
> = new Map([...anchors].map(([name, ids]) => [`reference/${name}`, ids]))

/** Every name a page has something about, with where that is on it. */
export function placesOn({ sections }: ReferencePage): Map<string, string> {
  const places = new Map<string, string>()
  for (const section of sections) {
    for (const name of section.part?.exports ?? [])
      places.set(name, sectionId(section))
    for (const list of section.lists)
      if (!list.title)
        for (const row of list.rows)
          for (const name of [row.name, ...(row.aliases ?? [])])
            places.set(name, rowId(section, list, row))
  }
  return places
}

/** Where the types are that a page's own text names, here or on another page. */
export function typeLinks(page: ReferencePage): ReadonlyMap<string, string> {
  const links = new Map(
    [...placesOn(page)].map(([name, anchor]) => [name, `#${anchor}`]),
  )
  for (const [name, at] of Object.entries(page.entry.elsewhere ?? {})) {
    const [other = '', target = ''] = at.split('#')
    const there = pages.get(other)
    const anchor = there && placesOn(there).get(target)
    if (anchor) links.set(name, url(other, anchor))
  }
  return links
}

export interface PageLink {
  readonly title: string
  readonly url: string
}

/** The other menus that have the same part, prop or function. */
export function alsoIn(page: ReferencePage, anchor: string): PageLink[] {
  const { menu, namespace } = page
  if (!menu || !namespace) return []
  return [...pages.values()].flatMap((other) => {
    if (!other.menu || other.menu === menu || !other.namespace) return []
    // A name of its own starts with the menu's: `DropdownMenu.createHandle`.
    const same = anchor.replace(new RegExp(`^${namespace}`), other.namespace)
    return anchors.get(other.name)?.has(same)
      ? [{ title: other.title, url: url(other.name, same) }]
      : []
  })
}

interface Explaining extends PageLink {
  readonly menus: readonly string[]
  readonly covers: readonly string[]
}

/** The pages that explain something, by its address: `dropdown-menu#item.keywords`. In the order they explain it. */
export function teachersOf(
  explaining: readonly Explaining[],
): ReadonlyMap<string, readonly PageLink[]> {
  const byName = new Map<string, { page: EntryPage; at: string }[]>()
  for (const page of pages.values())
    for (const { name, anchor } of codeNames(page, page.entry)) {
      const known = byName.get(name) ?? []
      byName.set(name, [...known, { page, at: `${page.name}#${anchor}` }])
    }
  const links = new Map<string, PageLink[]>()
  for (const { title, url, menus, covers } of explaining)
    for (const name of covers) {
      const short = [...pages.values()].flatMap(({ menu, namespace }) =>
        menu && menus.includes(menu)
          ? (byName.get(`${namespace}.${name}`) ?? [])
          : [],
      )
      for (const { at } of [...(byName.get(name) ?? []), ...short]) {
        const known = links.get(at) ?? []
        // A page can cover two names that are in one place.
        if (!known.some((link) => link.url === url))
          links.set(at, [...known, { title, url }])
      }
    }
  return links
}

export function explainedIn(
  explaining: readonly Explaining[],
): (page: string, anchor: string) => readonly PageLink[] {
  const links = teachersOf(explaining)
  return (page, anchor) => links.get(`${page}#${anchor}`) ?? []
}
