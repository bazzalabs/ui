import { type Menu, menuNames, menus, namespaceOf } from './menus'

/** Something with a name that a reader can look for: a prop, an attribute, a function, a type. */
export interface Row {
  /** As code has it: `keywords`, `data-highlighted`, `DropdownMenu.createHandle`. */
  readonly name: string
  readonly kind?: 'function' | 'context' | 'constant' | 'class' | 'type'
  /** Its whole type, or what a type is defined as. */
  readonly type?: string
  /** `type`, short enough for the row's own line. */
  readonly short?: string
  readonly required?: boolean
  readonly default?: string
  readonly description?: string
  /** The parameters of a function that say something about themselves. */
  readonly parameters?: readonly Parameter[]
  /** What a function says about its result. */
  readonly returns?: string
  /** Its other names in the same import. */
  readonly aliases?: readonly string[]
  /** Set on a type that other types use, and nothing exports. */
  readonly internal?: boolean
}

interface Parameter {
  readonly name: string
  readonly description: string
}

export const lists = [
  'Props',
  'State',
  'Data attributes',
  'CSS variables',
  'Options',
  'Returns',
  'Methods',
  'Column types',
  'Column methods',
] as const

export interface List {
  /** None for a section that is one list. */
  readonly title?: (typeof lists)[number]
  readonly rows: readonly Row[]
}

/** A part, a function with a lot to say, or a group of functions or types. */
export interface Section {
  /** `Item`, `useDataTableFilters`, `Hooks`. */
  readonly name: string
  readonly description?: string
  readonly lists: readonly List[]
  readonly part?: Part
}

interface Part {
  /** The element it renders. None for a part that only holds others. */
  readonly element?: string
  /** What it takes of the props every part has. */
  readonly shared: readonly string[]
  /** Whether it passes the element's own props on. */
  readonly native: boolean
  /** The names of its types and of what lists its attributes. */
  readonly exports: readonly string[]
}

/** What an import has. */
export interface Entry {
  /** Where the types are that it names and another page has: `Column` is at `filters#Column`. */
  readonly elsewhere?: Readonly<Record<string, string>>
  readonly parts: readonly Section[]
  readonly rest: readonly Section[]
}

/** Every page of the reference, by its name. */
export type Reference = Readonly<Record<string, Entry>>

export interface EntryPage {
  readonly name: string
  readonly title: string
  readonly summary: string
  /** What an app imports. A second one is the same component in another version. */
  readonly imports: readonly [string, ...string[]]
  /** What its parts are under in code. */
  readonly namespace?: string
  readonly menu?: Menu
}

/** The pages of the reference, in the sidebar's order. */
export const entries: readonly EntryPage[] = [
  ...menus.map((menu) => ({
    name: menu,
    title: menuNames[menu],
    summary: `Every part, prop, hook and type of ${menuNames[menu]}.`,
    imports: [`@bazza-ui/react/${menu}`] as const,
    namespace: namespaceOf(menu),
    menu,
  })),
  {
    name: 'loaders',
    title: 'Loaders',
    summary: 'The functions that fetch items for a menu.',
    imports: ['@bazza-ui/react/loaders'],
  },
  {
    name: 'kbd',
    title: 'Kbd',
    summary: 'The parts and functions that show a keyboard shortcut.',
    imports: ['@bazza-ui/react/kbd'],
    namespace: 'Kbd',
  },
  {
    name: 'video-player',
    title: 'Parts and hooks',
    summary: 'Every part, prop, hook and type of Video Player.',
    imports: ['@bazza-ui/react/video-player'],
    namespace: 'VideoPlayer',
  },
  {
    name: 'filters',
    title: 'Hook and columns',
    summary: 'The hook, column builder, operators and types behind Filters.',
    imports: ['@bazza-ui/filters'],
  },
  {
    name: 'filters-component',
    title: 'Filter bar parts',
    summary: 'Every part and prop of the component you install.',
    imports: ['@/components/ui/filter', '@/components/ui/filter/dropdown-menu'],
    namespace: 'Filter',
  },
  {
    name: 'tanstack-table',
    title: 'TanStack Table',
    summary: 'The functions that give your filters to TanStack Table.',
    imports: ['@bazza-ui/filters/tanstack-table'],
  },
]

const kebab = (name: string) =>
  name.replace(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase()

/** Where a section is on its page. */
export const sectionId = ({ name }: Pick<Section, 'name'>) =>
  kebab(name.replaceAll(' ', '-'))

/** Where a row is on its page: `item.keywords`, `item.state.disabled`, `useLoader`. */
export function rowId(section: Section, { title }: List, { name }: Row) {
  if (!title) return name
  // A prop and what the state has can have the same name, and so can an option and a result.
  const under = title === 'State' || title === 'Returns' ? kebab(title) : []
  return [sectionId(section), under, name].flat().join('.')
}

/** Names, and what looks like one and isn't: a comment or a value in quotes. */
export const tokens =
  /\/\/.*|'[^'\n]*'|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/g
export const namesIn = (type: string) => new Set(type.match(tokens))

/** What a section or row on the page carries the names in that the search finds it by. */
export const findable = (...names: readonly string[]) => ({
  'data-find': names.join(' ').toLowerCase(),
})

/** Where everything on a page is. */
export function anchorsOf(sections: readonly Section[]): string[] {
  return sections.flatMap((section) => [
    sectionId(section),
    ...(section.part?.shared ?? []).map(
      (name) => `${sectionId(section)}.${name}`,
    ),
    ...section.lists.flatMap((list) =>
      list.rows.map((row) => rowId(section, list, row)),
    ),
  ])
}

/** Props a page explains once, for all parts. */
const onEveryPart = new Set(['children', 'asChild'])

interface CodeName {
  /** What code calls it: `DropdownMenu.Item.keywords`, `createQueryLoader`. */
  readonly name: string
  /** The name it's listed under: a function may have two. */
  readonly listed: string
  /** Where it is on its page. */
  readonly anchor: string
}

/** What a page can explain: parts, props, functions, and what Filters takes and gives. */
export function codeNames(
  { namespace, menu }: EntryPage,
  { parts, rest }: Entry,
): CodeName[] {
  // Several menus export the same hooks, so theirs are `DropdownMenu.useItemContext`.
  const full = (name: string) =>
    menu && !name.startsWith(`${namespace}.`) ? `${namespace}.${name}` : name
  const once = (name: string, anchor: string) => ({
    name,
    listed: name,
    anchor,
  })
  return [
    ...parts.flatMap((part) => [
      once(`${namespace}.${part.name}`, sectionId(part)),
      ...part.lists
        .filter(({ title }) => title === 'Props')
        .flatMap((list) =>
          list.rows
            .filter(({ name }) => !onEveryPart.has(name))
            .map((row) =>
              once(
                `${namespace}.${part.name}.${row.name}`,
                rowId(part, list, row),
              ),
            ),
        ),
    ]),
    ...rest.flatMap((section) => [
      ...(section.lists.some(
        ({ title }) => title === 'Options' || title === 'Column types',
      )
        ? [once(section.name, sectionId(section))]
        : []),
      ...section.lists.flatMap((list) =>
        list.rows.flatMap((row) => {
          const anchor = rowId(section, list, row)
          if (list.title)
            return list.title === 'Returns'
              ? []
              : [once(`${section.name}.${row.name}`, anchor)]
          return row.kind === 'function' || row.kind === 'context'
            ? [row.name, ...(row.aliases ?? [])].map((name) => ({
                name: full(name),
                listed: full(row.name),
                anchor,
              }))
            : []
        }),
      ),
    ]),
  ]
}
