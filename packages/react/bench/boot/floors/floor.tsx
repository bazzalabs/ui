/**
 * The floor apps' parts: hand-written React with no `@bazza-ui/react` parts,
 * the same visible DOM as the menus they stand beside (a trigger, a popup with
 * a list of rows of the same roles, text and nesting) and only the JS it takes
 * to open, close, filter and highlight. What a menu can't beat.
 *
 * A floor's search does the same matching work as the library's: the same
 * text per row (`searchTextOf`), scored by a frozen copy of the library's
 * matcher (`floorFilter`, or Ship's `referenceFilter` over it), ranked as the
 * library's pipeline ranks (forced order, then items before branches, then
 * score; a group's rows kept together under its heading), and a deep search
 * reaches the same rows (a branch's rows unless it's found by its row alone
 * or disabled). `bench:boot` fails a step whose floor matches a different
 * number of rows than its target.
 */
import * as React from 'react'
import { createPortal } from 'react-dom'
import {
  type Density,
  floorFilter,
  forceOrderOf,
  HEIGHTS,
  searchTextOf,
  slotHeight,
} from '../../fixtures/menu-text.js'
import type { BenchList, Entry } from '../../fixtures/ship-menu.js'

export type { Density }

export interface FloorRow {
  readonly key: string
  readonly kind: 'row' | 'label' | 'separator' | 'empty'
  readonly role?: 'option' | 'menuitem' | 'menuitemcheckbox'
  readonly text: string
  readonly crumbs?: readonly string[]
  readonly detail?: string
  readonly meta?: string
  readonly checked?: boolean | 'mixed'
  readonly disabled?: boolean
}

/** A list's rows and the entry behind each (none for a heading or a separator). */
export interface Listed {
  readonly rows: FloorRow[]
  readonly entries: (Entry | undefined)[]
}

export type Filter = (
  value: string,
  search: string,
  keywords?: string[],
) => number

const OVERSCAN = 6

/** A row as `bench:boot` and the snapshot gate read it: as `ship-menu.tsx`'s `describeRow`. */
const describeRow = (row: FloorRow) =>
  row.kind === 'label'
    ? `# ${row.text}`
    : row.kind === 'separator'
      ? '---'
      : row.kind === 'empty'
        ? '(empty)'
        : [...(row.crumbs ?? []), row.text].join(' › ')

/** Rows at fixed heights, only those in view (and 6 either side) mounted. */
export function FloorRows({
  rows,
  highlighted,
  density,
  fit = false,
  onPointerEnterRow,
}: {
  readonly rows: readonly FloorRow[]
  readonly highlighted: number
  readonly density: Density
  readonly fit?: boolean
  readonly onPointerEnterRow?: (index: number) => void
}) {
  const viewport = React.useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = React.useState(0)
  const starts = React.useMemo(() => {
    const out = new Float64Array(rows.length + 1)
    let at = 0
    rows.forEach((row, index) => {
      out[index] = at
      at += slotHeight(density, row.kind, rows[index - 1]?.kind)
    })
    out[rows.length] = at
    return out
  }, [rows, density])
  const indexAt = (offset: number) => {
    let low = 0
    let high = Math.max(0, rows.length - 1)
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if ((starts[mid] ?? 0) <= offset) low = mid
      else high = mid - 1
    }
    return low
  }
  const first = Math.max(0, indexAt(scrollTop) - OVERSCAN)
  const last = Math.min(
    rows.length - 1,
    indexAt(scrollTop + HEIGHTS[density].max) + OVERSCAN,
  )
  // Keep the highlighted row in view.
  React.useLayoutEffect(() => {
    const element = viewport.current
    if (!element || highlighted < 0) return
    const start = starts[highlighted] ?? 0
    const end = starts[highlighted + 1] ?? start
    if (start < element.scrollTop) element.scrollTop = start
    else if (end > element.scrollTop + element.clientHeight)
      element.scrollTop = end - element.clientHeight
    setScrollTop(element.scrollTop)
  }, [highlighted, starts])
  React.useLayoutEffect(() => {
    const element = viewport.current as BenchList | null
    if (element) element.benchRows = () => rows.map(describeRow)
  }, [rows])
  const mounted: React.ReactNode[] = []
  for (let index = first; index <= last; index++) {
    const row = rows[index]
    if (!row) continue
    mounted.push(
      <div
        key={row.key}
        style={{ position: 'absolute', top: starts[index], left: 0, right: 0 }}
      >
        <FloorRowView
          row={row}
          density={density}
          highlighted={index === highlighted}
          {...(onPointerEnterRow
            ? { onPointerEnter: () => onPointerEnterRow(index) }
            : {})}
        />
      </div>,
    )
  }
  return (
    <div
      ref={viewport}
      className={fit ? 'viewport fit' : 'viewport'}
      data-density={density}
      data-count={rows.filter((row) => row.kind === 'row').length}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div
        className="track"
        style={{ height: starts[rows.length], position: 'relative' }}
      >
        {mounted}
      </div>
    </div>
  )
}

function FloorRowView({
  row,
  density,
  highlighted,
  onPointerEnter,
}: {
  readonly row: FloorRow
  readonly density: Density
  readonly highlighted: boolean
  readonly onPointerEnter?: () => void
}) {
  if (row.kind === 'empty') return <div className="empty">{row.text}</div>
  if (row.kind === 'separator') return <hr className="separator" />
  if (row.kind === 'label')
    return (
      <div
        role="presentation"
        className={
          density === 'command' ? 'group-label command' : 'group-label'
        }
      >
        {row.text}
      </div>
    )
  return (
    <div
      id={`floor-${row.key}`}
      role={row.role ?? 'option'}
      tabIndex={-1}
      className={density === 'command' ? 'row row-command' : 'row'}
      {...(row.role === 'option' || row.role === undefined
        ? { 'aria-selected': highlighted }
        : {})}
      {...(row.checked === undefined
        ? {}
        : { 'aria-checked': row.checked === 'mixed' ? 'mixed' : row.checked })}
      {...(row.disabled ? { 'aria-disabled': true, 'data-disabled': '' } : {})}
      {...(highlighted ? { 'data-highlighted': '' } : {})}
      onPointerEnter={onPointerEnter}
    >
      {row.checked === undefined ? null : (
        <span className="icon">
          <span
            aria-hidden
            data-box={
              row.checked === 'mixed' ? 'mixed' : row.checked ? 'on' : 'off'
            }
          />
        </span>
      )}
      <span className="label">
        {row.crumbs?.map((crumb, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a path's names can repeat
          <span key={at} className="crumb">
            {crumb}
          </span>
        ))}
        {row.text}
        {row.detail === undefined ? null : (
          <span className="detail">{row.detail}</span>
        )}
      </span>
      {row.meta === undefined ? null : <span className="meta">{row.meta}</span>}
    </div>
  )
}

/** The next row the keys reach from `from`, by `step`: headings and disabled rows passed over. */
export function nextRow(
  rows: readonly FloorRow[],
  from: number,
  step: 1 | -1,
): number {
  for (
    let index = from + step;
    index >= 0 && index < rows.length;
    index += step
  ) {
    const row = rows[index]
    if (row?.kind === 'row' && !row.disabled) return index
  }
  return from
}

export function firstRow(rows: readonly FloorRow[]) {
  return nextRow(rows, -1, 1)
}

// ─── Searching as the library does ───────────────────────────────────────────

/** A row a search can reach, where it sits. */
interface Reached {
  readonly entry: Entry
  readonly key: string
  readonly crumbs: readonly string[]
  /** The group it's in (its key and heading): `null` for a loose row. */
  readonly group: { readonly key: string; readonly label?: string } | null
  readonly disabled: boolean
}

/**
 * Every row of `entries` a search reaches, in tree order: a group's rows with
 * its membership, a checkbox's tree children after it, a branch's row, and
 * with `deep`, a branch's rows after the branch's name (outside its group),
 * unless it's found by its row alone (a page's `searchedInside: false`, a
 * disabled submenu). A row under a disabled branch is disabled with it.
 */
export function reachable(
  entries: readonly Entry[],
  deep: boolean,
  key = 'r',
  crumbs: readonly string[] = [],
  group: Reached['group'] = null,
  disabled = false,
): Reached[] {
  const found: Reached[] = []
  entries.forEach((entry, index) => {
    const at = `${key}.${index}`
    if (entry.kind === 'separator') return
    if (entry.kind === 'group') {
      found.push(
        ...reachable(
          entry.items,
          deep,
          at,
          crumbs,
          { key: at, ...(entry.label ? { label: entry.label } : {}) },
          disabled,
        ),
      )
      return
    }
    const off = disabled || entry.disabled === true
    found.push({ entry, key: at, crumbs, group, disabled: off })
    if (entry.kind === 'checkbox' && entry.children)
      found.push(...reachable(entry.children, deep, at, crumbs, group, off))
    if (entry.kind !== 'page' && entry.kind !== 'submenu') return
    const inside =
      entry.kind === 'page'
        ? entry.searchedInside !== false
        : entry.disabled !== true
    if (deep && inside)
      found.push(
        ...reachable(
          entry.items,
          deep,
          at,
          [...crumbs, entry.label],
          null,
          off,
        ),
      )
  })
  return found
}

const rowOf = (reached: Reached): FloorRow => {
  const { entry, key, crumbs, disabled } = reached
  const base = {
    key,
    kind: 'row' as const,
    text: 'label' in entry ? (entry.label ?? '') : '',
    ...(crumbs.length > 0 ? { crumbs } : {}),
    ...(disabled ? { disabled } : {}),
    ...('detail' in entry && entry.detail !== undefined
      ? { detail: entry.detail }
      : {}),
  }
  if (entry.kind === 'checkbox')
    return {
      ...base,
      role: 'menuitemcheckbox',
      checked: entry.checked,
      ...(entry.meta === undefined ? {} : { meta: entry.meta }),
    }
  return {
    ...base,
    role:
      entry.kind === 'page' || entry.kind === 'submenu' ? 'menuitem' : 'option',
  }
}

interface Scored {
  readonly reached: Reached
  readonly score: number
  readonly order: number
}

const byOrderThenScore = (a: Scored, b: Scored) =>
  a.order - b.order || b.score - a.score

/**
 * The rows `typed` matches among `reached`, ranked as the library's pipeline
 * ranks them (`menu-core`'s `data/pipeline.ts`, `data/sort.ts`): each scored
 * by `filter` over its value and keywords; a group's matching rows together,
 * by forced order then score, the group placed by its best; loose rows by
 * forced order then score; then all by forced order, items before branches,
 * score.
 */
export function rank(
  reached: readonly Reached[],
  typed: string,
  filter: Filter = floorFilter,
): Listed {
  const groups = new Map<string, { label?: string; rows: Scored[] }>()
  const loose: Scored[] = []
  for (const each of reached) {
    const text = searchTextOf(each.entry)
    if (text === undefined) continue
    const keywords = (text.keywords ?? [])
      .map((keyword) => keyword.trim())
      .filter(Boolean)
    const score = filter(
      text.value.trim(),
      typed,
      keywords.length > 0 ? keywords : undefined,
    )
    if (score <= 0) continue
    const forced = forceOrderOf(each.entry)
    const order =
      forced.forceOrderMinScore !== undefined &&
      score < forced.forceOrderMinScore
        ? 0
        : (forced.forceOrder ?? 0)
    const scored = { reached: each, score, order }
    if (each.group === null) loose.push(scored)
    else {
      const group = groups.get(each.group.key) ?? {
        ...(each.group.label ? { label: each.group.label } : {}),
        rows: [],
      }
      group.rows.push(scored)
      groups.set(each.group.key, group)
    }
  }
  type Placed = {
    order: number
    kind: number
    score: number
    label?: string
    rows: Scored[]
  }
  const placed: Placed[] = [
    ...[...groups.values()].map((group): Placed => {
      group.rows.sort(byOrderThenScore)
      return {
        order: Math.min(...group.rows.map((row) => row.order)),
        kind: 0,
        score: Math.max(...group.rows.map((row) => row.score)),
        ...(group.label ? { label: group.label } : {}),
        rows: group.rows,
      }
    }),
    ...loose.sort(byOrderThenScore).map(
      (row): Placed => ({
        order: row.order,
        kind:
          row.reached.entry.kind === 'page' ||
          row.reached.entry.kind === 'submenu'
            ? 1
            : 0,
        score: row.score,
        rows: [row],
      }),
    ),
  ]
  placed.sort(
    (a, b) => a.order - b.order || a.kind - b.kind || b.score - a.score,
  )
  const listed: Listed = { rows: [], entries: [] }
  for (const each of placed) {
    if (each.label !== undefined) {
      listed.rows.push({
        key: `${each.rows[0]?.reached.group?.key}-label`,
        kind: 'label',
        text: each.label,
      })
      listed.entries.push(undefined)
    }
    for (const row of each.rows) {
      listed.rows.push(rowOf(row.reached))
      listed.entries.push(row.reached.entry)
    }
  }
  return listed
}

/** A list with nothing typed: every row in its place, under its headings. */
export function browse(entries: readonly Entry[]): Listed {
  const listed: Listed = { rows: [], entries: [] }
  const add = (items: readonly Entry[], key: string, disabled: boolean) =>
    items.forEach((entry, index) => {
      const at = `${key}.${index}`
      if (entry.kind === 'group') {
        if (entry.label) {
          listed.rows.push({ key: at, kind: 'label', text: entry.label })
          listed.entries.push(undefined)
        }
        add(entry.items, at, disabled)
      } else if (entry.kind === 'separator') {
        listed.rows.push({ key: at, kind: 'separator', text: '' })
        listed.entries.push(undefined)
      } else {
        const off = disabled || entry.disabled === true
        listed.rows.push(
          rowOf({ entry, key: at, crumbs: [], group: null, disabled: off }),
        )
        listed.entries.push(entry)
        if (entry.kind === 'checkbox' && entry.children)
          add(entry.children, at, off)
      }
    })
  add(entries, 'b', false)
  return listed
}

/** A list's rows for what's typed: browsed, searched, or searched deep (`minLength` letters on). */
export function search(
  entries: readonly Entry[],
  typed: string,
  {
    deep,
    minLength = 2,
    filter,
  }: { deep: boolean; minLength?: number; filter?: Filter },
): Listed {
  if (typed === '') return browse(entries)
  const listed = rank(
    reachable(entries, deep && typed.length >= minLength),
    typed,
    filter,
  )
  if (listed.rows.length === 0) {
    listed.rows.push({ key: 'empty', kind: 'empty', text: 'No matches.' })
    listed.entries.push(undefined)
  }
  return listed
}

// ─── A family's typical menu ─────────────────────────────────────────────────

/** A family's typical menu: a trigger, then a popup of rows, roled as its target's are. */
export function FloorMenu({
  rows: labels,
  opener,
  popup = 'menu',
  input = false,
}: {
  readonly rows: readonly string[]
  /** What opens it: a button's click, a right click on an area, a combobox's input, `@` typed. */
  readonly opener: 'button' | 'area' | 'input' | 'mention'
  /** Its popup: a menu's (a dialog), a command menu's (a modal dialog), or a listbox alone. */
  readonly popup?: 'menu' | 'command' | 'listbox'
  /** A search box in the popup. */
  readonly input?: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const [highlighted, setHighlighted] = React.useState(-1)
  const entries = React.useMemo(
    () => labels.map((label): Entry => ({ kind: 'item', label })),
    [labels],
  )
  const rows = React.useMemo(() => {
    if (search === '') return browse(entries).rows
    return rank(reachable(entries, false), search).rows
  }, [entries, search])
  const close = React.useCallback(() => {
    setOpen(false)
    setSearch('')
    setHighlighted(-1)
  }, [])
  React.useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      else if (event.key === 'ArrowDown')
        setHighlighted((at) => nextRow(rows, at, 1))
      else if (event.key === 'ArrowUp')
        setHighlighted((at) => nextRow(rows, at, -1))
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, rows, close])
  const list = (
    <div role="listbox" className="list scroll">
      {rows.map((row, index) => (
        <div
          key={row.key}
          id={`floor-${row.key}`}
          role="option"
          tabIndex={-1}
          aria-selected={index === highlighted}
          className="row"
          {...(index === highlighted ? { 'data-highlighted': '' } : {})}
        >
          {row.text}
        </div>
      ))}
    </div>
  )
  const box = input ? (
    <input
      className="input"
      aria-label="Search"
      role="combobox"
      aria-expanded
      value={search}
      onChange={(event) => {
        setSearch(event.target.value)
        setHighlighted(0)
      }}
      // biome-ignore lint/a11y/noAutofocus: the menu's search takes focus as it opens
      autoFocus
    />
  ) : null
  return (
    <>
      {opener === 'button' ? (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
        >
          Open
        </button>
      ) : opener === 'area' ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: a context menu's area, as ContextMenu.Trigger renders it
        <div
          className="area"
          onContextMenu={(event) => {
            event.preventDefault()
            setOpen(true)
          }}
        >
          Area
        </div>
      ) : opener === 'input' ? (
        <input
          className="input"
          aria-label="Fruit"
          role="combobox"
          aria-expanded={open}
          value={search}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setSearch(event.target.value)
            setOpen(true)
          }}
        />
      ) : (
        <textarea
          className="host"
          aria-label="Message"
          onChange={(event) => {
            const text = event.target.value
            const at = text.lastIndexOf('@')
            if (at < 0) return close()
            setOpen(true)
            setSearch(text.slice(at + 1))
          }}
        />
      )}
      {open
        ? createPortal(
            popup === 'listbox' ? (
              <div className="popup">{list}</div>
            ) : (
              <div
                role="dialog"
                className={popup === 'command' ? 'command-popup' : 'popup'}
              >
                {box}
                {list}
              </div>
            ),
            document.body,
          )
        : null}
    </>
  )
}
