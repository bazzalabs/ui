/**
 * `deep-search-scaling`'s floor: the same tree's root rows, and for what's
 * typed every row under the root matched and ranked as the library's are
 * (`floor.tsx`'s `search`, from the first letter), drawn as the same
 * deep-result rows: each after the branches it's under.
 */
import * as React from 'react'
import { createPortal } from 'react-dom'
import type { Entry } from '../../fixtures/ship-menu.js'
import type { Nesting } from '../scaling.js'
import { type ScaleNode, type Shape, scalingTree } from '../scaling-data.js'
import { defineTarget } from '../target.js'
import { FloorRows, firstRow, nextRow, search as searchRows } from './floor.js'

/** The tree as entries: a branch a submenu or a page, as the target nests it. */
function toEntries(nodes: readonly ScaleNode[], nesting: Nesting): Entry[] {
  return nodes.map((node): Entry => {
    if (node.nodes === undefined) return { kind: 'item', label: node.label }
    const items = toEntries(node.nodes, nesting)
    return nesting === 'subpages'
      ? { kind: 'page', label: node.label, items }
      : { kind: 'submenu', label: node.label, items }
  })
}

function FloorScaling({
  data,
  nesting,
}: {
  readonly data: readonly Entry[]
  readonly nesting: Nesting
}) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const [highlighted, setHighlighted] = React.useState(-1)
  const rows = React.useMemo(
    () => searchRows(data, search, { deep: true, minLength: 1 }).rows,
    [data, search],
  )
  React.useLayoutEffect(() => setHighlighted(firstRow(rows)), [rows])
  const close = () => {
    setOpen(false)
    setSearch('')
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Open
      </button>
      {open
        ? createPortal(
            <div
              role="dialog"
              className={nesting === 'subpages' ? 'command-popup' : 'popup'}
            >
              <input
                className="input"
                placeholder="Search…"
                role="combobox"
                aria-expanded
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') close()
                  else if (event.key === 'ArrowDown')
                    setHighlighted((at) => nextRow(rows, at, 1))
                  else if (event.key === 'ArrowUp')
                    setHighlighted((at) => nextRow(rows, at, -1))
                  else return
                  event.preventDefault()
                }}
                // biome-ignore lint/a11y/noAutofocus: the menu's search takes focus as it opens
                autoFocus
              />
              <div role="listbox" className="list">
                <FloorRows
                  rows={rows}
                  highlighted={highlighted}
                  density={nesting === 'subpages' ? 'command' : 'menu'}
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

export function defineFloorScaling(shape: Shape, nesting: Nesting) {
  defineTarget({
    prepare: () => toEntries(scalingTree(shape), nesting),
    Closed: ({ data }) => <FloorScaling data={data} nesting={nesting} />,
    Interactive: ({ data }) => <FloorScaling data={data} nesting={nesting} />,
  })
}
