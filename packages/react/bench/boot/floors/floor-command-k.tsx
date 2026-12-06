import * as React from 'react'
import { createPortal } from 'react-dom'
import {
  type CommandKOpener,
  firstPageRows,
  useCommandMenuItems,
  WATCH_PAGE,
} from '../../fixtures/command-k-items.js'
import { type CommandKData, commandKData } from '../../fixtures/data.js'
import type { Entry, PageEntry } from '../../fixtures/ship-menu.js'
import { defineTarget } from '../target.js'
import { FloorRows, firstRow, nextRow, search as searchRows } from './floor.js'

/**
 * `command-k`'s floor: the same items, pages and deep search, drawn by hand,
 * its searches matched and ranked as the library's (`floor.tsx`'s `search`).
 */

/** The pages to `id`, outermost first. */
function pathTo(
  entries: readonly Entry[],
  id: string,
): PageEntry[] | undefined {
  for (const entry of entries) {
    if (entry.kind === 'group') {
      const inside = pathTo(entry.items, id)
      if (inside) return inside
    } else if (entry.kind === 'page') {
      if (entry.id === id) return [entry]
      const inside = pathTo(entry.items, id)
      if (inside) return [entry, ...inside]
    }
  }
  return undefined
}

function FloorCommandK({
  data,
  hotkey = true,
  trigger = false,
  opener,
}: {
  readonly data: CommandKData
  readonly hotkey?: boolean
  readonly trigger?: boolean
  readonly opener?: CommandKOpener
}) {
  const { open, setOpen, shown } = useCommandMenuItems(data, hotkey, opener)
  const [stack, setStack] = React.useState<readonly PageEntry[]>([])
  const [search, setSearch] = React.useState('')
  const [highlighted, setHighlighted] = React.useState(-1)
  // As it opens: on the page it's asked to, else the first.
  const [wasOpen, setWasOpen] = React.useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    setSearch('')
    setStack(
      open && shown.page !== undefined
        ? (pathTo(shown.items, shown.page) ?? [])
        : [],
    )
  }
  // The first page searches every page from the second letter; a page, its own rows.
  const listed = React.useMemo(() => {
    const page = stack.at(-1)
    return searchRows(page?.items ?? shown.items, search, {
      deep: page === undefined,
    })
  }, [shown.items, stack, search])
  React.useLayoutEffect(() => setHighlighted(firstRow(listed.rows)), [listed])
  const crumb = stack.at(-1)?.label.replace(/…$/, '')
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown')
      setHighlighted((at) => nextRow(listed.rows, at, 1))
    else if (event.key === 'ArrowUp')
      setHighlighted((at) => nextRow(listed.rows, at, -1))
    else if (event.key === 'Escape') setOpen(false)
    else if (event.key === 'Backspace' && search === '' && stack.length > 0)
      setStack((was) => was.slice(0, -1))
    else if (event.key === 'Enter') {
      const entry = listed.entries[highlighted]
      if (entry?.kind === 'page') {
        setStack((was) => [...was, entry])
        setSearch('')
      } else if (entry !== undefined) setOpen(false)
    } else return
    event.preventDefault()
  }
  return (
    <>
      {trigger ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          Search
        </button>
      ) : null}
      {open
        ? createPortal(
            <>
              <div className="backdrop" role="presentation" />
              <div
                role="dialog"
                aria-label="Command menu"
                className="command-popup"
              >
                <div className="well">
                  {crumb ? <span className="crumb">{crumb}</span> : null}
                  <input
                    key={stack.length}
                    aria-label={crumb ? `Search ${crumb}` : 'Search commands'}
                    placeholder={
                      stack.length === 0
                        ? 'Type a command or search…'
                        : (stack.at(-1)?.placeholder ?? 'Search…')
                    }
                    className="input"
                    role="combobox"
                    aria-expanded
                    aria-activedescendant={
                      listed.rows[highlighted] === undefined
                        ? undefined
                        : `floor-${listed.rows[highlighted]?.key}`
                    }
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={onKeyDown}
                    // biome-ignore lint/a11y/noAutofocus: the menu's search takes focus as it opens
                    autoFocus
                  />
                </div>
                <div role="listbox" className="list">
                  <FloorRows
                    rows={listed.rows}
                    highlighted={highlighted}
                    density="command"
                  />
                </div>
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  )
}

function Interactive({ data }: { data: CommandKData }) {
  const [opener] = React.useState<CommandKOpener>(() => ({ current: null }))
  return (
    <>
      <button
        type="button"
        data-bench="open-on"
        onClick={() => opener.current?.(WATCH_PAGE)}
      >
        Watch…
      </button>
      <FloorCommandK data={data} opener={opener} />
    </>
  )
}

defineTarget({
  prepare: commandKData,
  Closed: ({ data }) => <FloorCommandK data={data} hotkey={false} trigger />,
  Interactive,
  info: (data) => ({ rows: firstPageRows(data) }),
})
