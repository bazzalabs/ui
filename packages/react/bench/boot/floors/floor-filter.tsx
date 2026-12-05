import * as React from 'react'
import { createPortal } from 'react-dom'
import { type FilterData, filterData } from '../../fixtures/data.js'
import { useFilterMenu } from '../../fixtures/filter-items.js'
import { floorReferenceFilter } from '../../fixtures/menu-text.js'
import type { Entry, SubmenuEntry } from '../../fixtures/ship-menu.js'
import { defineTarget } from '../target.js'
import { FloorRows, nextRow, search as searchRows } from './floor.js'

/**
 * `filter`'s floor: the same items, submenus (nested ones too) and ticks,
 * drawn by hand. Two letters or more at its root, or in a submenu that
 * searches inside, search every row under it, each shown after the submenus
 * it's in; else a list filters its own rows.
 */

/** The submenus `path` names, each among the one before's rows. */
function submenusAt(
  items: readonly Entry[],
  path: readonly string[],
): SubmenuEntry[] {
  const found: SubmenuEntry[] = []
  let rows = items
  for (const label of path) {
    const find = (entries: readonly Entry[]): SubmenuEntry | undefined => {
      for (const entry of entries) {
        if (entry.kind === 'group') {
          const inside = find(entry.items)
          if (inside) return inside
        } else if (entry.kind === 'submenu' && entry.label === label)
          return entry
      }
      return undefined
    }
    const entry = find(rows)
    if (entry === undefined) break
    found.push(entry)
    rows = entry.items
  }
  return found
}

function FloorSubmenu({
  entry,
  onEnterSubmenu,
}: {
  readonly entry: SubmenuEntry
  readonly onEnterSubmenu: (label: string) => void
}) {
  const [search, setSearch] = React.useState('')
  const [highlighted, setHighlighted] = React.useState(-1)
  const inside = React.useMemo(
    () =>
      searchRows(entry.items, search, {
        deep: entry.searchesInside === true,
        filter: floorReferenceFilter,
      }),
    [entry.items, entry.searchesInside, search],
  )
  React.useLayoutEffect(
    () => setHighlighted(search === '' ? -1 : nextRow(inside.rows, -1, 1)),
    [inside, search],
  )
  return (
    <div role="dialog" className="popup">
      <input
        className="input"
        placeholder={entry.searchPlaceholder ?? 'Search…'}
        role="combobox"
        aria-expanded
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
          entry.onSearchChange?.(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown')
            setHighlighted((at) => nextRow(inside.rows, at, 1))
          else if (event.key === 'ArrowUp')
            setHighlighted((at) => nextRow(inside.rows, at, -1))
          else if (event.key === 'Enter') {
            const row = inside.entries[highlighted]
            if (row?.kind === 'checkbox')
              row.onCheckedChange(row.checked !== true)
            else if (row?.kind === 'item') row.onSelect?.()
          } else return
          event.preventDefault()
        }}
      />
      <div role="listbox" className="list">
        <FloorRows
          rows={inside.rows}
          highlighted={highlighted}
          density="menu"
          fit
          onPointerEnterRow={(index) => {
            setHighlighted(index)
            const row = inside.entries[index]
            if (row?.kind === 'submenu') onEnterSubmenu(row.label)
          }}
        />
      </div>
    </div>
  )
}

function FloorFilter({ data }: { readonly data: FilterData }) {
  const menu = useFilterMenu(data)
  const [search, setSearch] = React.useState('')
  const [path, setPath] = React.useState<readonly string[]>([])
  const [highlighted, setHighlighted] = React.useState(-1)
  const open = submenusAt(menu.items, path)
  const latest = React.useRef(open)
  latest.current = open
  // Tells a property's entry it opened, and closed, as the fixture's submenus do.
  const property = path[0] ?? null
  React.useEffect(() => {
    if (property === null) return
    const entry = latest.current[0]
    entry?.onOpenChange?.(true)
    return () => entry?.onOpenChange?.(false)
  }, [property])
  const close = () => {
    menu.onOpenChange(false)
    setPath([])
    setSearch('')
  }
  // Closed with nothing to animate: complete at once.
  const complete = React.useRef(menu.onOpenChangeComplete)
  complete.current = menu.onOpenChangeComplete
  React.useEffect(() => {
    if (!menu.open) complete.current(false)
  }, [menu.open])
  React.useEffect(() => {
    if (!menu.open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })
  const root = React.useMemo(
    () =>
      searchRows(menu.items, search, {
        deep: true,
        filter: floorReferenceFilter,
      }),
    [menu.items, search],
  )
  // A search highlights its first row, as the library's does.
  React.useLayoutEffect(() => {
    if (search !== '') setHighlighted(nextRow(root.rows, -1, 1))
  }, [root, search])
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={menu.open}
        aria-label={menu.on ? 'Filter, on' : 'Filter'}
        onClick={() => (menu.open ? close() : menu.onOpenChange(true))}
      >
        <span aria-hidden data-icon="filter" />
      </button>
      {menu.open
        ? createPortal(
            <div
              style={{ position: 'fixed', top: 24, left: 0, display: 'flex' }}
            >
              <div role="dialog" className="popup">
                <input
                  className="input"
                  placeholder="Filter by…"
                  role="combobox"
                  aria-expanded
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    menu.onSearchChange(event.target.value)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown')
                      setHighlighted((at) => nextRow(root.rows, at, 1))
                    else if (event.key === 'ArrowUp')
                      setHighlighted((at) => nextRow(root.rows, at, -1))
                    else return
                    event.preventDefault()
                  }}
                  // biome-ignore lint/a11y/noAutofocus: the menu's search takes focus as it opens
                  autoFocus
                />
                <div role="listbox" className="list">
                  <FloorRows
                    rows={root.rows}
                    highlighted={highlighted}
                    density="menu"
                    fit
                    onPointerEnterRow={(index) => {
                      setHighlighted(index)
                      const row = root.entries[index]
                      if (row?.kind === 'submenu' && row.label !== path[0])
                        setPath([row.label])
                    }}
                  />
                </div>
              </div>
              {open.map((entry, depth) => (
                <FloorSubmenu
                  key={path.slice(0, depth + 1).join('/')}
                  entry={entry}
                  onEnterSubmenu={(label) => {
                    if (path[depth + 1] !== label)
                      setPath([...path.slice(0, depth + 1), label])
                  }}
                />
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

defineTarget({
  prepare: filterData,
  Closed: ({ data }) => <FloorFilter data={data} />,
  Interactive: ({ data }) => <FloorFilter data={data} />,
  info: (data) => ({
    rows: data.groups.flatMap((group) =>
      group.fields.map((field) => field.label),
    ),
  }),
})
