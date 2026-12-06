import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { DropdownMenu } from '../../dropdown-menu/index.js'

/**
 * Rows removed while the popup animates out, after its store closed: what's
 * left takes its edges, and the List's count follows, at once, as on the
 * base code.
 */

const CSS = `
  [data-testid="popup"] { transition: opacity 800ms linear; }
  [data-testid="popup"][data-ending-style] { opacity: 0; }
`

let setItems: (items: string[]) => void = () => {}
function Rows() {
  const [items, set] = React.useState(['Alpha', 'Beta', 'Gamma'])
  setItems = set
  return (
    <>
      {items.map((label) => (
        <DropdownMenu.Item key={label} data-row="" value={label}>
          {label}
        </DropdownMenu.Item>
      ))}
    </>
  )
}
const MemoRows = React.memo(Rows)

function App() {
  return (
    <DropdownMenu.Root>
      <style>{CSS}</style>
      <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {({ filteredCount }) => (
                  <>
                    <div data-testid="count">{filteredCount}</div>
                    <MemoRows />
                  </>
                )}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const rows = () =>
  [...document.querySelectorAll<HTMLElement>('[data-row]')].map(
    (row) =>
      `${row.textContent}${row.hasAttribute('data-first') ? ' first' : ''}${row.hasAttribute('data-last') ? ' last' : ''}`,
  )
const count = () =>
  document.querySelector('[data-testid="count"]')?.textContent ?? null
const ending = () =>
  document
    .querySelector('[data-testid="popup"]')
    ?.hasAttribute('data-ending-style') ?? false

let mounted: { root: Root; container: HTMLElement } | null = null
afterEach(() => {
  mounted?.root.unmount()
  mounted?.container.remove()
  mounted = null
})

describe('rows removed while the popup animates out', () => {
  it.each([
    {
      what: 'two rows',
      next: ['Alpha', 'Beta'],
      rows: ['Alpha first', 'Beta last'],
      count: '2',
    },
    { what: 'no rows', next: [], rows: [], count: '0' },
  ])('to $what: its rows and count follow at once', async (expected) => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    mounted = { root, container }
    root.render(<App />)
    await wait(80)
    await userEvent.click(
      document.querySelector('[data-testid="trigger"]') as HTMLElement,
    )
    await wait(250)
    expect(count()).toBe('3')
    await userEvent.keyboard('{Escape}')
    await wait(120)
    expect(ending()).toBe(true)
    setItems(expected.next)
    await wait(150)
    expect(ending()).toBe(true)
    expect(rows()).toEqual(expected.rows)
    expect(count()).toBe(expected.count)
  })
})
