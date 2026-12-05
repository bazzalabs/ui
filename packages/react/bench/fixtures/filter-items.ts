/**
 * Ship's Filter menu's items (`shell/FilterMenu.tsx`'s `FilterMenu` and
 * `valueEntries`, `shell/SidebarFilterMenu.tsx`'s time and text rows): what
 * the `filter` fixture (`filter.tsx`) and its floor app show.
 */
import * as React from 'react'
import { addAppTime } from './app-time.js'
import type {
  FilterData,
  FilterField,
  FilterValue,
  NestedGroup,
} from './data.js'
import type { CheckboxEntry, Entry } from './ship-menu.js'

const NONE = '__none__'
const TIME_PRESETS = ['15 minutes', '1 hour', '1 day', '1 week', '30 days']

/** The values an option stands for: its own, or its children's at any depth. */
const leavesOf = (option: FilterValue): readonly string[] =>
  option.children === undefined
    ? [option.value]
    : [
        ...(option.holdsOwn === true ? [option.value] : []),
        ...option.children.flatMap(leavesOf),
      ]

/** A plural noun's singular: "statuses" → "status". */
const singular = (noun: string) =>
  noun.endsWith('ies')
    ? `${noun.slice(0, -3)}y`
    : /(ch|sh|ss|us)es$/.test(noun)
      ? noun.slice(0, -2)
      : noun.replace(/s$/, '')

/** A submenu's rows as it opened: the ticked ones, the rest, and those with none. */
interface Layout {
  readonly picked: readonly string[]
  readonly shown: readonly string[]
  readonly folded: readonly string[]
}

/** The window's filters: the values ticked of each field (`SidebarFilters`). */
function useFilters(initial: ReadonlyMap<string, readonly string[]>) {
  const [ticked, setTicked] = React.useState(initial)
  return {
    ticked,
    of: (field: string) => ticked.get(field) ?? [],
    tick: (field: string, values: readonly string[], on: boolean) =>
      setTicked((was) => {
        const next = new Map(was)
        const now = (was.get(field) ?? []).filter((v) => !values.includes(v))
        const list = on ? [...now, ...values] : now
        if (list.length === 0) next.delete(field)
        else next.set(field, list)
        return next
      }),
    set: (field: string, value: string) =>
      setTicked((was) => new Map(was).set(field, [value])),
    remove: (field: string) =>
      setTicked((was) => {
        const next = new Map(was)
        next.delete(field)
        return next
      }),
    clear: () => setTicked(new Map()),
  }
}

type Filters = ReturnType<typeof useFilters>

/**
 * Ship's `FilterMenu`'s own state and its `items`, made again on every
 * render while it shows (Ship's `observer`): the open state, the searches,
 * the submenus open and the layout each keeps, what's unfolded.
 */
export function useFilterMenu(data: FilterData) {
  const start = performance.now()
  const filters = useFilters(data.ticked)
  const [open, setOpen] = React.useState(false)
  // Its rows stay through the exit motion, made again only once it's opened again.
  const [shown, setShown] = React.useState(false)
  const [searched, setSearched] = React.useState('')
  // A submenu's search is its own: one closing clears its words, never the next one's.
  const [typed, setTyped] = React.useState<{
    readonly field: string
    readonly text: string
  } | null>(null)
  const typedIn = (field: string) => (typed?.field === field ? typed.text : '')
  const [openFields, setOpenFields] = React.useState<ReadonlySet<string>>(
    new Set(),
  )
  const [unfolded, setUnfolded] = React.useState<ReadonlySet<string>>(new Set())
  const layouts = React.useRef(new Map<string, Layout>()).current
  const onSubmenu = (field: string, opened: boolean) => {
    layouts.delete(field)
    setOpenFields((was) => {
      const next = new Set(was)
      if (opened) next.add(field)
      else next.delete(field)
      return next
    })
    if (!opened)
      setUnfolded((was) => {
        if (!was.has(field)) return was
        const next = new Set(was)
        next.delete(field)
        return next
      })
  }
  const searching = searched !== '' || (typed !== null && typed.text !== '')
  // What each value keeps under the other conditions: fewer, the more is ticked elsewhere.
  const countOf = (field: string, value: string) => {
    const base = data.counts.get(`${field}:${value}`) ?? 0
    let elsewhere = 0
    for (const [other, values] of filters.ticked)
      if (other !== field) elsewhere += values.length
    return Math.floor((base * 8) / (8 + elsewhere))
  }
  const itemsOf = (each: FilterField): Entry[] => {
    if (each.nested !== undefined) return nestedEntries(filters, each, countOf)
    if (each.kind === 'time')
      return timeEntries(filters, each, typedIn(each.field), countOf)
    if (each.kind === 'text')
      return textEntries(filters, each, typedIn(each.field))
    return valueEntries(filters, each, countOf, {
      submenu: searching
        ? undefined
        : {
            kept: openFields.has(each.field)
              ? layouts.get(each.field)
              : undefined,
            keep: (layout) => {
              if (openFields.has(each.field)) layouts.set(each.field, layout)
            },
            unfolded: unfolded.has(each.field),
            unfold: () => setUnfolded((was) => new Set([...was, each.field])),
          },
    })
  }
  const submenu = (each: FilterField): Entry => ({
    kind: 'submenu',
    label: each.label,
    icon: each.field,
    maxHeight: 'none',
    searchable: true,
    ...(each.nested === undefined ? {} : { searchesInside: true as const }),
    searchPlaceholder:
      each.kind === 'text'
        ? `Enter ${each.label.toLowerCase()}…`
        : each.kind === 'time'
          ? '3 days, since Friday…'
          : `${each.label}…`,
    // A text's is its box alone till something's typed.
    ...(each.kind === 'text' ? { empty: false as const } : {}),
    onSearchChange: (text) =>
      setTyped((was) =>
        text === '' && was?.field !== each.field
          ? was
          : { field: each.field, text },
      ),
    onOpenChange: (opened) => onSubmenu(each.field, opened),
    items: itemsOf(each),
  })
  // Its rows are made while it shows.
  const items: Entry[] =
    !open && !shown
      ? []
      : [
          ...data.groups.flatMap(({ label, fields }): Entry[] =>
            fields.length === 0
              ? []
              : [{ kind: 'group', label, items: fields.map(submenu) }],
          ),
          ...(filters.ticked.size > 0
            ? [
                { kind: 'separator' as const },
                {
                  kind: 'item' as const,
                  label: 'Clear filters',
                  icon: 'close',
                  onSelect: () => filters.clear(),
                },
              ]
            : []),
        ]
  const on = filters.ticked.size > 0
  addAppTime(start)
  return {
    items,
    on,
    open,
    onOpenChange: (next: boolean) => {
      setOpen(next)
      if (next) setShown(true)
    },
    onOpenChangeComplete: (next: boolean) => {
      if (next) return
      // Laid out afresh as it opens again.
      setShown(false)
      setUnfolded(new Set())
      setOpenFields(new Set())
      layouts.clear()
    },
    onSearchChange: setSearched,
  }
}

interface View {
  readonly submenu:
    | {
        readonly kept: Layout | undefined
        readonly keep: (layout: Layout) => void
        readonly unfolded: boolean
        readonly unfold: () => void
      }
    | undefined
}

/** A field's values as rows to tick, counted: ticked first, those with none folded. */
function valueEntries(
  filters: Filters,
  field: FilterField,
  countOf: (field: string, value: string) => number,
  view: View,
): Entry[] {
  const options = field.values
  const picked = filters.of(field.field)
  const tally = (option: FilterValue) =>
    leavesOf(option).reduce((n, value) => n + countOf(field.field, value), 0)
  const meta = (n: number) =>
    n === 0
      ? {}
      : { meta: `${n} ${n === 1 ? field.counted[0] : field.counted[1]}` }
  const row = (option: FilterValue): CheckboxEntry => {
    const all = leavesOf(option)
    const on = all.filter((value) => picked.includes(value)).length
    return {
      kind: 'checkbox',
      label: option.label,
      // A parent stands for its children: ticked when all are, mixed when some are.
      checked: on === 0 ? false : on === all.length ? true : 'mixed',
      onCheckedChange: (next) => filters.tick(field.field, all, next),
      ...(option.detail === undefined ? {} : { detail: option.detail }),
      ...(option.keywords === undefined ? {} : { keywords: option.keywords }),
      ...meta(tally(option)),
      ...(option.children === undefined
        ? {}
        : { children: option.children.map(row) }),
    }
  }
  const ticked = (option: FilterValue) =>
    leavesOf(option).some((value) => picked.includes(value))
  const layOut = (): Layout => {
    const first = options.filter(ticked)
    const rest = options.filter((option) => !first.includes(option))
    const empty = (option: FilterValue) =>
      tally(option) === 0 && !ticked(option)
    const folded = rest.filter(empty)
    return {
      picked: first.map((option) => option.value),
      shown: rest
        .filter((option) => !empty(option))
        .map((option) => option.value),
      folded: [
        ...folded.filter((option) => option.value !== NONE),
        ...folded.filter((option) => option.value === NONE),
      ].map((option) => option.value),
    }
  }
  const { submenu } = view
  const layout = submenu?.kept ?? layOut()
  if (submenu !== undefined && submenu.kept === undefined) submenu.keep(layout)
  const byValue = new Map(options.map((option) => [option.value, option]))
  const rows = (values: readonly string[]) =>
    values.flatMap((value) => {
      const option = byValue.get(value)
      return option === undefined ? [] : [row(option)]
    })
  const head = rows(layout.picked)
  // A folded value ticked since it was laid out (from a search) shows with the rest.
  const tickedNow = (value: string) => {
    const option = byValue.get(value)
    return option === undefined ? picked.includes(value) : ticked(option)
  }
  const folded = layout.folded.filter((value) => !tickedNow(value))
  const fold = submenu !== undefined && !submenu.unfolded && folded.length > 0
  const body = rows(
    fold ? [...layout.shown, ...layout.folded.filter(tickedNow)] : layout.shown,
  )
  const tail = fold ? [] : rows(layout.folded)
  const apart: Entry[] =
    head.length > 0 && (body.length > 0 || tail.length > 0 || fold)
      ? [{ kind: 'separator' }]
      : []
  if (!fold || submenu === undefined)
    return [...head, ...apart, ...body, ...tail]
  const n = folded.length
  return [
    ...head,
    ...apart,
    ...body,
    ...(body.length > 0 ? [{ kind: 'separator' as const }] : []),
    {
      kind: 'item',
      label: `Show ${n} ${n === 1 ? singular(field.noun) : field.noun} with no ${field.counted[1]}`,
      icon: 'hidden',
      closeOnSelect: false,
      onSelect: submenu.unfold,
    },
  ]
}

const upper = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

/** A time field's rows: within and older than each preset, ticked as one's set. */
function timeEntries(
  filters: Filters,
  field: FilterField,
  typed: string,
  countOf: (field: string, value: string) => number,
): Entry[] {
  const set = filters.of(field.field)[0]
  const text = typed.trim()
  if (text === '') {
    const presets = (op: 'below' | 'above'): Entry[] =>
      TIME_PRESETS.map((preset): Entry => {
        const value = `${op}:${preset}`
        const n = countOf(field.field, value)
        return {
          kind: 'checkbox',
          label: `${upper(op === 'below' ? 'within' : 'older than')} ${preset}`,
          icon: field.field,
          checked: set === value,
          onCheckedChange: (on) =>
            on ? filters.set(field.field, value) : filters.remove(field.field),
          ...(n === 0 ? {} : { meta: `${n} ${n === 1 ? 'chat' : 'chats'}` }),
        }
      })
    return [...presets('below'), { kind: 'separator' }, ...presets('above')]
  }
  return [
    {
      kind: 'item',
      label: 'Try “3 days” or “since friday”',
      icon: field.field,
      disabled: true,
      keywords: [text],
      order: -1,
    },
  ]
}

/** A text field's rows: nothing until something's typed, then each way to compare it. */
function textEntries(
  filters: Filters,
  field: FilterField,
  typed: string,
): Entry[] {
  const words = typed.trim()
  if (words === '') return []
  return ['equals', 'not equals', 'contains', 'does not contain'].map(
    (op): Entry => ({
      kind: 'item',
      label: `${op} ${words}`,
      keywords: [words],
      order: -1,
      onSelect: () => filters.set(field.field, `${op}:${words}`),
    }),
  )
}

/**
 * The made-up nested property's rows: a submenu for each group, as deep as
 * it goes, each searching its own subtree; values ticked as any property's.
 */
function nestedEntries(
  filters: Filters,
  field: FilterField,
  countOf: (field: string, value: string) => number,
): Entry[] {
  const picked = filters.of(field.field)
  const rows = (group: NestedGroup): Entry[] => [
    ...(group.groups ?? []).map(
      (inner): Entry => ({
        kind: 'submenu',
        label: inner.label,
        icon: field.field,
        maxHeight: 'none',
        searchable: true,
        searchesInside: true,
        searchPlaceholder: `${inner.label}…`,
        items: rows(inner),
      }),
    ),
    ...(group.values ?? []).map((value): Entry => {
      const n = countOf(field.field, value.value)
      return {
        kind: 'checkbox',
        label: value.label,
        checked: picked.includes(value.value),
        onCheckedChange: (next) =>
          filters.tick(field.field, [value.value], next),
        ...(n === 0 ? {} : { meta: `${n} ${n === 1 ? 'chat' : 'chats'}` }),
      }
    }),
  ]
  return rows({ label: field.label, groups: field.nested ?? [] })
}
