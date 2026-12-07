import { act, cleanup, fireEvent, render } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { useSurfaceContext } from '../listbox/index.js'
import type { ListboxStore } from '../listbox/store/ListboxStore.js'

/**
 * The store keeps its rows' document order once it's checked it, and trusts
 * it while no element was added or removed in their document (UI-837). These
 * hold it to the order `compareDocumentPosition` gives, after every change:
 * random, seeded sequences of rows reordered, added, removed, moved into
 * and out of wrappers, renamed, disabled and windowed, each read right after
 * the change (before its mutations reach the observer) or once it settles,
 * and a subpage and a virtualized list. `NAV_SEQUENCES=<n>` runs more
 * sequences (30 by default), `NAV_SEED=<n>` one.
 */

afterEach(() => cleanup())

interface Row {
  key: string
  wrap: 0 | 1 | 2
  disabled: boolean
}

/** A seeded random source (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let store: ListboxStore | null = null
function StoreProbe() {
  store = useSurfaceContext().store
  return null
}

let setState: (state: { rows: Row[]; tick: number }) => void = () => {}
function Rows({ initial }: { initial: Row[] }) {
  const [state, set] = React.useState({ rows: initial, tick: 0 })
  setState = set
  const item = (row: Row) => (
    <DropdownMenu.Item
      key={row.key}
      value={row.key}
      data-testid={row.key}
      disabled={row.disabled}
    >
      {row.key}
      {state.tick % 2 === 1 ? ' ·' : ''}
    </DropdownMenu.Item>
  )
  // Rows in wrappers 1 and 2 go in a wrapper element each, where they are
  const out: React.ReactNode[] = []
  for (const row of state.rows) {
    if (row.wrap === 0) out.push(item(row))
    else
      out.push(
        <div key={`w-${row.key}`} data-wrap={row.wrap}>
          {item(row)}
        </div>,
      )
  }
  return <>{out}</>
}

function Menu({ initial }: { initial: Row[] }) {
  return (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <StoreProbe />
              <DropdownMenu.Input data-testid="input" />
              <DropdownMenu.List>
                <Rows initial={initial} />
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/** The enabled rows' ids in the order `compareDocumentPosition` gives. */
function documentOrder(): string[] {
  const rows = [
    ...document.querySelectorAll<HTMLElement>(
      '[role="menuitem"], [role="option"]',
    ),
  ].filter((row) => !row.hasAttribute('data-disabled'))
  rows.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )
  return rows.map((row) => row.getAttribute('data-testid') as string)
}

const highlighted = () =>
  document.querySelector('[data-highlighted]')?.getAttribute('data-testid') ??
  null

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

const OPS = [
  'shuffle',
  'insert',
  'remove',
  'swap',
  'move',
  'wrap',
  'rename',
  'disable',
  'window',
  'parent',
] as const

let nextKey = 0
function change(
  rows: Row[],
  op: (typeof OPS)[number],
  next: () => number,
): Row[] {
  const pick = () => Math.floor(next() * rows.length)
  const copy = [...rows]
  switch (op) {
    case 'shuffle':
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j] as Row, copy[i] as Row]
      }
      return copy
    case 'insert':
      copy.splice(Math.floor(next() * (copy.length + 1)), 0, {
        key: `n${nextKey++}`,
        wrap: 0,
        disabled: false,
      })
      return copy
    case 'remove':
      if (copy.length > 2) copy.splice(pick(), 1)
      return copy
    case 'swap': {
      const i = pick()
      const j = Math.min(copy.length - 1, i + 1)
      ;[copy[i], copy[j]] = [copy[j] as Row, copy[i] as Row]
      return copy
    }
    case 'move': {
      const [row] = copy.splice(pick(), 1)
      copy.splice(Math.floor(next() * (copy.length + 1)), 0, row as Row)
      return copy
    }
    case 'wrap': {
      const i = pick()
      const row = copy[i] as Row
      copy[i] = { ...row, wrap: ((row.wrap + 1) % 3) as Row['wrap'] }
      return copy
    }
    case 'disable': {
      const i = pick()
      const row = copy[i] as Row
      copy[i] = { ...row, disabled: !row.disabled }
      return copy
    }
    case 'window': {
      // A hand-rolled window: rows mount and unmount from either end
      const start = Math.floor(next() * 3)
      return copy.slice(start).concat(copy.slice(0, start))
    }
    default:
      return copy
  }
}

const SEQUENCES = Number(process.env.NAV_SEQUENCES ?? 30)
const STEPS = 10

describe('the kept document order of a menu’s rows', () => {
  it(`matches \`compareDocumentPosition\` over ${SEQUENCES} random sequences of ${STEPS} changes`, async () => {
    const failures: string[] = []
    const only = Number(process.env.NAV_SEED ?? 0)
    for (let seed = only || 1; seed <= (only || SEQUENCES); seed++) {
      const next = random(seed)
      nextKey = 0
      let rows: Row[] = Array.from({ length: 8 }, (_, i) => ({
        key: `r${i}`,
        wrap: 0,
        disabled: false,
      }))
      let tick = 0
      render(<Menu initial={rows} />)
      await settle()
      const input = document.querySelector(
        '[data-testid="input"]',
      ) as HTMLElement
      input.focus()
      const ops: string[] = []
      for (let step = 0; step < STEPS; step++) {
        const op = OPS[Math.floor(next() * OPS.length)] as (typeof OPS)[number]
        ops.push(op)
        rows = change(rows, op, next)
        if (op === 'rename' || op === 'parent') tick++
        const snapshot = { rows, tick }
        // Read right after the change, before its mutations reach the
        // observer, or once it settles
        const now = next() < 0.5
        act(() => setState(snapshot))
        if (!now) await settle()
        const expected = documentOrder()
        const kept = store?.getVisibleItemIds() ?? []
        if (JSON.stringify(kept) !== JSON.stringify(expected)) {
          failures.push(
            `seed ${seed} step ${step + 1} (${ops.join(',')}): kept ${kept} | document ${expected}`,
          )
          break
        }
        // Keys move through it in that order
        const presses = 1 + Math.floor(next() * 3)
        let wrong = false
        for (let i = 0; i < presses; i++) {
          const from = highlighted()
          act(() => {
            fireEvent.keyDown(input, { key: 'ArrowDown' })
          })
          const order = documentOrder()
          const at = from === null ? -1 : order.indexOf(from)
          const want = order[(at + 1) % order.length] ?? null
          if (from !== null && at !== -1 && highlighted() !== want) {
            failures.push(
              `seed ${seed} step ${step + 1} (${ops.join(',')}): ArrowDown from ${from} went to ${highlighted()}, not ${want}`,
            )
            wrong = true
            break
          }
        }
        if (wrong) break
        await settle()
      }
      cleanup()
      if (failures.length >= 10) break
    }
    expect(failures).toEqual([])
  }, 300_000)

  it('follows rows reordered while a subpage covers them', async () => {
    let setOrder: (order: string[]) => void = () => {}
    function RootRows() {
      const [order, set] = React.useState(['A', 'B', 'C'])
      setOrder = set
      return (
        <>
          {order.map((key) => (
            <DropdownMenu.Item key={key} value={key} data-testid={key}>
              {key}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.SubpageTrigger
            data-testid="to-page"
            value="to-page"
            targetPageId="page"
          >
            Page
          </DropdownMenu.SubpageTrigger>
        </>
      )
    }
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List data-testid="root-list">
                  <RootRows />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              <DropdownMenu.Subpage pageId="page">
                <DropdownMenu.Surface>
                  <DropdownMenu.List data-testid="page-list">
                    <DropdownMenu.SubpageBackItem
                      data-testid="back"
                      value="back"
                    >
                      Back
                    </DropdownMenu.SubpageBackItem>
                    <DropdownMenu.Item data-testid="inner" value="inner">
                      Inner
                    </DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Subpage>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await settle()
    const rootList = document.querySelector(
      '[data-testid="root-list"]',
    ) as HTMLElement
    rootList.focus()
    const press = async (target: HTMLElement, key: string) => {
      act(() => {
        fireEvent.keyDown(target, { key })
      })
      await settle()
    }
    await press(rootList, 'ArrowDown')
    expect(highlighted()).toBe('B')
    fireEvent.click(
      document.querySelector('[data-testid="to-page"]') as HTMLElement,
    )
    await settle()
    expect(document.querySelector('[data-testid="inner"]')).not.toBeNull()
    await act(async () => setOrder(['C', 'A', 'B']))
    await settle()
    fireEvent.click(
      document.querySelector('[data-testid="back"]') as HTMLElement,
    )
    await settle()
    const list = document.querySelector(
      '[data-testid="root-list"]',
    ) as HTMLElement
    list.focus()
    const from = highlighted()
    await press(list, 'ArrowDown')
    const order = ['C', 'A', 'B', 'to-page']
    const at = from === null ? -1 : order.indexOf(from)
    expect(highlighted()).toBe(order[(at + 1) % order.length])
    expect(store === null).toBe(false)
  })

  it('in a virtualized list scrolled to another window, keeps the items’ order', async () => {
    const VALUES = Array.from({ length: 30 }, (_, i) => `v${i}`)
    let setStart: (start: number) => void = () => {}
    function VirtualRows() {
      const { store } = useSurfaceContext()
      const [start, set] = React.useState(0)
      setStart = set
      React.useEffect(() => {
        store.setVirtualized(true)
        store.setVirtualItems(VALUES.map((value) => ({ value })))
      }, [store])
      return (
        <>
          {VALUES.slice(start, start + 5).map((value) => (
            <DropdownMenu.Item key={value} value={value} data-testid={value}>
              {value}
            </DropdownMenu.Item>
          ))}
        </>
      )
    }
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List data-testid="list">
                  <VirtualRows />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await settle()
    const list = document.querySelector('[data-testid="list"]') as HTMLElement
    list.focus()
    const seen: (string | null)[] = []
    for (let i = 0; i < 3; i++) {
      act(() => {
        fireEvent.keyDown(list, { key: 'ArrowDown' })
      })
      seen.push(list.getAttribute('aria-activedescendant'))
    }
    await act(async () => setStart(10))
    await settle()
    for (let i = 0; i < 3; i++) {
      act(() => {
        fireEvent.keyDown(list, { key: 'ArrowDown' })
      })
      seen.push(list.getAttribute('aria-activedescendant'))
    }
    await act(async () => setStart(2))
    await settle()
    act(() => {
      fireEvent.keyDown(list, { key: 'ArrowUp' })
    })
    seen.push(list.getAttribute('aria-activedescendant'))
    expect(seen).toEqual(['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v5'])
  })
})
