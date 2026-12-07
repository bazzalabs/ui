import { act, cleanup, fireEvent, render } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import type { NodeDef } from './data-first/types.js'

/**
 * What a highlight move keeps (UI-837 pins it, as the base code does it):
 * the one highlighted row, `aria-activedescendant` on whatever has focus,
 * the row scrolled into view, keyboard order (wrap, Home and End, rows that
 * share a value, disabled rows, rows added, removed or moved while the user
 * navigates), the order the root's `onHighlightChange` and the rows see the
 * move in, and what the List's render function is given.
 */

interface Row {
  key: string
  label: string
  value?: string
  disabled?: boolean
}

const rowsOf = (...labels: string[]): Row[] =>
  labels.map((label) => ({ key: label, label, value: label }))

let setRows: (rows: Row[]) => void = () => {}
const highlights: { id: string | null; domBefore: (string | null)[] }[] = []
const commits: (string | null)[][] = []
const childrenStates: { search: string; filteredCount: number }[] = []

function Menu({
  initial,
  input = true,
  loop,
  fn = false,
}: {
  initial: Row[]
  input?: boolean
  loop?: boolean
  fn?: boolean
}) {
  const [rows, set] = React.useState(initial)
  setRows = set
  const items = rows.map((row) => (
    <DropdownMenu.Item
      key={row.key}
      data-testid={row.key}
      value={row.value}
      disabled={row.disabled}
    >
      {row.label}
    </DropdownMenu.Item>
  ))
  return (
    <React.Profiler id="menu" onRender={() => commits.push(highlighted())}>
      <DropdownMenu.Root
        defaultOpen
        onHighlightChange={(id) =>
          highlights.push({ id, domBefore: highlighted() })
        }
      >
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface loop={loop}>
                {input && <DropdownMenu.Input data-testid="input" />}
                <DropdownMenu.List data-testid="list">
                  {fn
                    ? (state) => {
                        childrenStates.push(state)
                        return items
                      }
                    : items}
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </React.Profiler>
  )
}

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
function highlighted(): (string | null)[] {
  return [
    ...document.querySelectorAll(
      '[role="option"][data-highlighted], [role="menuitem"][data-highlighted]',
    ),
  ].map((row) => row.getAttribute('data-testid'))
}
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })

let scrolled: (string | null)[] = []
beforeEach(() => {
  highlights.length = 0
  commits.length = 0
  childrenStates.length = 0
  scrolled = []
  Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
    scrolled.push(this.getAttribute('data-testid'))
  })
})
afterEach(() => {
  cleanup()
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
})

async function open(props: React.ComponentProps<typeof Menu>) {
  render(<Menu {...props} />)
  await settle()
  const target = byTestId(
    props.input === false ? 'list' : 'input',
  ) as HTMLElement
  target.focus()
  return target
}

/** Presses `key` on `target`; what's highlighted then. */
async function press(target: HTMLElement, key: string) {
  act(() => {
    fireEvent.keyDown(target, { key })
  })
  await settle()
  return highlighted()
}

describe('a highlight move', () => {
  for (const input of [true, false]) {
    it(`${input ? 'from the input' : 'from the list'}: one row, its id as \`aria-activedescendant\`, scrolled into view`, async () => {
      const target = await open({ initial: rowsOf('A', 'B', 'C', 'D'), input })
      expect(highlighted()).toEqual(['A'])
      const steps: [string, string][] = [
        ['ArrowDown', 'B'],
        ['ArrowDown', 'C'],
        ['ArrowUp', 'B'],
        ['End', 'D'],
        ['Home', 'A'],
      ]
      for (const [key, expected] of steps) {
        scrolled = []
        expect(await press(target, key)).toEqual([expected])
        // The highlighted row's store id (its `value` here), as before
        expect(target.getAttribute('aria-activedescendant')).toBe(expected)
        expect(scrolled).toEqual([expected])
        expect(Element.prototype.scrollIntoView).toHaveBeenLastCalledWith({
          block: 'nearest',
        })
      }
      // The other's `aria-activedescendant` stays unset
      const other = byTestId(input ? 'list' : 'input')
      expect(other?.getAttribute('aria-activedescendant') ?? null).toBeNull()
    })
  }

  it('of rows whose value is their text, through a row whose text changes', async () => {
    // Plain-text rows (no `value`), so each row's key is the text it read
    const plain = (...labels: string[]): Row[] =>
      labels.map((label) => ({ key: label, label }))
    const target = await open({ initial: plain('A', 'B', 'C') })
    expect(highlighted()).toEqual(['A'])
    expect(await press(target, 'ArrowDown')).toEqual(['B'])
    // C's text, and so its value, changes: the highlight still reaches it
    await act(async () =>
      setRows([
        { key: 'A', label: 'A' },
        { key: 'B', label: 'B' },
        { key: 'C', label: 'Cee' },
      ]),
    )
    await settle()
    expect(await press(target, 'ArrowDown')).toEqual(['C'])
    expect(target.getAttribute('aria-activedescendant')).toBe('Cee')
    expect(await press(target, 'ArrowUp')).toEqual(['B'])
    expect(await press(target, 'ArrowDown')).toEqual(['C'])
  })

  it('PageDown and PageUp leave it where it is', async () => {
    const target = await open({ initial: rowsOf('A', 'B', 'C') })
    expect(await press(target, 'ArrowDown')).toEqual(['B'])
    expect(await press(target, 'PageDown')).toEqual(['B'])
    expect(await press(target, 'PageUp')).toEqual(['B'])
  })

  it('wraps past either end, and stops there without `loop`', async () => {
    let target = await open({ initial: rowsOf('A', 'B', 'C') })
    expect(await press(target, 'ArrowUp')).toEqual(['C'])
    expect(await press(target, 'ArrowDown')).toEqual(['A'])
    cleanup()
    target = await open({ initial: rowsOf('A', 'B', 'C'), loop: false })
    expect(await press(target, 'ArrowUp')).toEqual(['A'])
    expect(await press(target, 'End')).toEqual(['C'])
    expect(await press(target, 'ArrowDown')).toEqual(['C'])
  })

  it('skips disabled rows, at either end too', async () => {
    const target = await open({
      initial: [
        { key: 'A', label: 'A', value: 'A', disabled: true },
        { key: 'B', label: 'B', value: 'B' },
        { key: 'C', label: 'C', value: 'C', disabled: true },
        { key: 'D', label: 'D', value: 'D' },
        { key: 'E', label: 'E', value: 'E', disabled: true },
      ],
    })
    expect(highlighted()).toEqual(['B'])
    expect(await press(target, 'ArrowDown')).toEqual(['D'])
    expect(await press(target, 'ArrowDown')).toEqual(['B'])
    expect(await press(target, 'End')).toEqual(['D'])
    expect(await press(target, 'Home')).toEqual(['B'])
  })

  it('of rows that share a value: highlights them together, where the later one is', async () => {
    // One item for both, ordered by the element its ref has: the later row's
    const target = await open({
      initial: [
        { key: 'head', label: 'Head', value: 'head' },
        { key: 'open-1', label: 'Open', value: 'open' },
        { key: 'middle', label: 'Middle', value: 'middle' },
        { key: 'open-2', label: 'Open', value: 'open' },
        { key: 'tail', label: 'Tail', value: 'tail' },
      ],
    })
    expect(highlighted()).toEqual(['head'])
    const keys = ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp']
    const seen: (string | null)[][] = []
    for (const key of keys) seen.push(await press(target, key))
    expect(seen).toEqual([
      ['middle'],
      ['open-1', 'open-2'],
      ['tail'],
      ['head'],
      ['tail'],
    ])
  })

  it('follows rows added, removed or moved while it navigates, in document order', async () => {
    const target = await open({ initial: rowsOf('A', 'B', 'C', 'D') })
    expect(await press(target, 'ArrowDown')).toEqual(['B'])
    // A row added after the highlighted one, and one before it
    await act(async () => setRows(rowsOf('A', 'B', 'X', 'C', 'D')))
    await settle()
    expect(await press(target, 'ArrowDown')).toEqual(['X'])
    await act(async () => setRows(rowsOf('Y', 'A', 'B', 'X', 'C', 'D')))
    await settle()
    expect(await press(target, 'ArrowUp')).toEqual(['B'])
    // The next row removed
    await act(async () => setRows(rowsOf('Y', 'A', 'B', 'C', 'D')))
    await settle()
    expect(await press(target, 'ArrowDown')).toEqual(['C'])
    // Moved without registering again (keyed rows reordered)
    await act(async () => setRows(rowsOf('D', 'C', 'B', 'A', 'Y')))
    await settle()
    expect(highlighted()).toEqual(['C'])
    expect(await press(target, 'ArrowDown')).toEqual(['B'])
    expect(await press(target, 'ArrowDown')).toEqual(['A'])
    expect(await press(target, 'ArrowUp')).toEqual(['B'])
    // The highlighted row removed: the store moves it on as before
    await act(async () => setRows(rowsOf('D', 'C', 'A', 'Y')))
    await settle()
    const after = highlighted()
    expect(after).toHaveLength(1)
    expect(await press(target, 'ArrowDown')).not.toEqual(after)
  })

  it('reaches `onHighlightChange` before it renders, and every commit shows one row', async () => {
    const target = await open({ initial: rowsOf('A', 'B', 'C') })
    highlights.length = 0
    commits.length = 0
    await press(target, 'ArrowDown')
    await press(target, 'ArrowDown')
    await press(target, 'Home')
    // Home clears the highlight and highlights the first row: two calls,
    // in one commit
    expect(highlights).toEqual([
      { id: 'B', domBefore: ['A'] },
      { id: 'C', domBefore: ['B'] },
      { id: null, domBefore: ['C'] },
      { id: 'A', domBefore: ['C'] },
    ])
    expect(commits.length).toBeGreaterThan(0)
    for (const commit of commits) expect(commit).toHaveLength(1)
  })

  it('leaves the List’s render function given the current search and count', async () => {
    const target = await open({
      initial: rowsOf('Alpha', 'Beta', 'Gamma'),
      fn: true,
    })
    await press(target, 'ArrowDown')
    await press(target, 'ArrowDown')
    expect(childrenStates.at(-1)).toEqual({ search: '', filteredCount: 3 })
    fireEvent.change(target, { target: { value: 'a' } })
    await settle()
    await press(target, 'ArrowDown')
    const last = childrenStates.at(-1)
    expect(last?.search).toBe('a')
    expect(last?.filteredCount).toBe(
      document.querySelectorAll('[role="option"], [role="menuitem"]').length,
    )
  })
})

describe('a highlight move in a data-first list', () => {
  const item = (value: string, disabled = false): NodeDef =>
    ({
      kind: 'item',
      value,
      disabled,
      render: ({ props }) => (
        <DropdownMenu.Item {...props} data-testid={value}>
          {value}
        </DropdownMenu.Item>
      ),
    }) as NodeDef
  let setContent: (content: NodeDef[]) => void = () => {}
  function DataRows() {
    const { nodes, renderNode } = DropdownMenu.useDataList()
    return <>{nodes.map(renderNode)}</>
  }
  function DataMenu({ initial }: { initial: NodeDef[] }) {
    const [content, set] = React.useState(initial)
    setContent = set
    return (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface content={content}>
                <DropdownMenu.Input data-testid="input" />
                <DropdownMenu.List>
                  <DataRows />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  it('moves in its order, skips disabled rows, and follows new content', async () => {
    render(
      <DataMenu initial={[item('A'), item('B', true), item('C'), item('D')]} />,
    )
    await settle()
    const input = byTestId('input') as HTMLElement
    input.focus()
    expect(highlighted()).toEqual(['A'])
    const steps: [string, string][] = [
      ['ArrowDown', 'C'],
      ['ArrowDown', 'D'],
      ['ArrowDown', 'A'],
      ['End', 'D'],
      ['ArrowUp', 'C'],
      ['Home', 'A'],
    ]
    for (const [key, expected] of steps) {
      scrolled = []
      expect(await press(input, key)).toEqual([expected])
      expect(input.getAttribute('aria-activedescendant')).toBe(
        (byTestId(expected) as HTMLElement).id,
      )
      expect(scrolled).toEqual([expected])
    }
    await act(async () =>
      setContent([item('A'), item('X'), item('C'), item('D')]),
    )
    await settle()
    expect(await press(input, 'ArrowDown')).toEqual(['X'])
    expect(await press(input, 'ArrowDown')).toEqual(['C'])
  })
})
