import type * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { DropdownMenu } from '../../dropdown-menu/index.js'

/**
 * The row a menu highlights as it opens, in a menu whose rows don't all
 * register in the same commit, as the base code does it (UI-836 pins it): a
 * row whose value is its text registers a commit after a row with a `value`
 * (it reads its text first), so of a plain row and a row with a `value`
 * after it, the row with the value takes the first highlight. Outside
 * `act`, in a real browser, mounted open (React's default lane) or opened
 * by the trigger (a click's sync lane, or a key's).
 */

const MENUS: Record<string, { rows: React.ReactNode; first: string }> = {
  'an icon row, then plain rows': {
    first: 'first',
    rows: (
      <>
        <DropdownMenu.Item data-testid="first">
          <span>★</span> Copy
        </DropdownMenu.Item>
        <DropdownMenu.Item data-testid="second">Paste</DropdownMenu.Item>
        <DropdownMenu.Item data-testid="third">Cut</DropdownMenu.Item>
      </>
    ),
  },
  'a plain row, then a row with a value': {
    first: 'second',
    rows: (
      <>
        <DropdownMenu.Item data-testid="first">Copy</DropdownMenu.Item>
        <DropdownMenu.Item data-testid="second" value="paste">
          Paste
        </DropdownMenu.Item>
        <DropdownMenu.Item data-testid="third">Cut</DropdownMenu.Item>
      </>
    ),
  },
  'a checkbox row, then a plain row': {
    first: 'first',
    rows: (
      <>
        <DropdownMenu.CheckboxItem data-testid="first">
          Wrap
        </DropdownMenu.CheckboxItem>
        <DropdownMenu.Item data-testid="second">Paste</DropdownMenu.Item>
      </>
    ),
  },
}

function Menu({ rows, open }: { rows: React.ReactNode; open?: boolean }) {
  return (
    <DropdownMenu.Root defaultOpen={open}>
      <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>{rows}</DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const highlighted = () =>
  [...document.querySelectorAll('[data-highlighted]')].map((element) =>
    element.getAttribute('data-testid'),
  )

let mounted: { root: Root; container: HTMLElement } | null = null
function mount(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  root.render(node)
  mounted = { root, container }
}

afterEach(() => {
  mounted?.root.unmount()
  mounted?.container.remove()
  mounted = null
})

describe('the first highlight as a menu opens', () => {
  for (const [name, { rows, first }] of Object.entries(MENUS)) {
    describe(name, () => {
      it(`mounted open: the ${first} row`, async () => {
        mount(<Menu rows={rows} open />)
        await wait(300)
        expect(highlighted()).toEqual([first])
      })

      for (const how of ['click', 'keyboard'] as const) {
        it(`opened by ${how}: the ${first} row`, async () => {
          mount(<Menu rows={rows} />)
          await wait(100)
          const trigger = document.querySelector<HTMLElement>(
            '[data-testid="trigger"]',
          ) as HTMLElement
          if (how === 'click') {
            await userEvent.click(trigger)
          } else {
            trigger.focus()
            await userEvent.keyboard('{Enter}')
          }
          await wait(300)
          expect(document.querySelector('[data-testid="first"]')).not.toBeNull()
          expect(highlighted()).toEqual([first])
        })
      }
    })
  }
})
