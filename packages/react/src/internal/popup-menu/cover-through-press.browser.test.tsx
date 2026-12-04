import { Dialog } from '@base-ui/react/dialog'
import { act, render } from '@testing-library/react'
// Its `cdp()` session typed as Playwright's (the provider's augmentation)
import type {} from '@vitest/browser-playwright'
import type * as React from 'react'
import { describe, expect, it } from 'vitest'
import { cdp, page, userEvent } from 'vitest/browser'
import { Combobox } from '../../combobox/index.js'
import { CommandMenu } from '../../command-menu/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { LAYER_PORTAL } from './layer/dom-environment.js'

// ============================================================================
// A modal menu inside a modal Base UI Dialog: a press on the page closes the
// menu alone (UI-803). The press closes the menu as it goes down, on the
// menu's cover; its release and click must land on that cover too, which
// takes the press until it's over rather than going inert as the menu
// closes: a click goes to the nearest element its `pointerdown` and
// `pointerup` both lie in, and one coming up on the Dialog's backdrop under
// the cover would click `<body>`, which the Dialog takes as a press outside
// it. Each menu that can be modal (SuggestionMenu never is; CommandMenu on
// our dialog layer since UI-801), with an exit animation (its cover kept
// while it exits) and without.
//
// The released tree's values (a git archive of a05e3f53, every menu on Base
// UI's popover or dialog, its portal nested in the Dialog's): each closed
// alone (`outside-press`), the Dialog open, the press's click landing in
// Base UI's portals; with an exit animation, its cover inert through the
// exit. Ours, before the fix: the click landed on `<body>`, and the Dialog
// closed too (`dialog: false outside-press`).
// ============================================================================

let changes: string[] = []
const record = (name: string) => (open: boolean, details: { reason: string }) =>
  changes.push(`${name}: ${open} ${details.reason}`)

const TRIGGER = {
  position: 'fixed',
  top: 60,
  left: 20,
  width: 120,
  height: 30,
} as const
const EXIT_STYLE =
  '.exits { transition: opacity 600ms linear } .exits[data-ending-style] { opacity: 0 } .exits-long { transition: opacity 3000ms linear } .exits-long[data-ending-style] { opacity: 0 }'

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

interface Menu {
  render(className: string): React.ReactNode
  open(): Promise<void>
}

const clickTrigger = () =>
  userEvent.click(byTestId('trigger') as Element) as Promise<void>

const menus: Record<string, Menu> = {
  DropdownMenu: {
    render: (className) => (
      <DropdownMenu.Root onOpenChange={record('menu')}>
        <DropdownMenu.Trigger data-testid="trigger" style={TRIGGER}>
          Menu
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup" className={className}>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>Apple</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    ),
    open: clickTrigger,
  },
  ContextMenu: {
    render: (className) => (
      <ContextMenu.Root onOpenChange={record('menu')}>
        <ContextMenu.Trigger data-testid="trigger" style={TRIGGER}>
          Area
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup data-testid="popup" className={className}>
              <ContextMenu.Surface>
                <ContextMenu.List>
                  <ContextMenu.Item>Apple</ContextMenu.Item>
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ),
    open: () =>
      userEvent.click(byTestId('trigger') as Element, {
        button: 'right',
      }) as Promise<void>,
  },
  Select: {
    render: (className) => (
      <Select.Root onOpenChange={record('menu')}>
        <Select.Trigger data-testid="trigger" style={TRIGGER}>
          <Select.Value placeholder="Fruit" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup data-testid="popup" className={className}>
              <Select.Surface>
                <Select.List>
                  <Select.Item value="apple">Apple</Select.Item>
                </Select.List>
              </Select.Surface>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ),
    open: clickTrigger,
  },
  'Combobox (modal)': {
    render: (className) => (
      <Combobox.Root
        modal
        onOpenChange={record('menu')}
        items={[{ value: 'apple', label: 'Apple' }]}
      >
        <Combobox.Input
          data-testid="trigger"
          aria-label="Fruit"
          style={TRIGGER}
        />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup" className={className}>
              <Combobox.Surface>
                <Combobox.List>
                  <Combobox.Item value="apple">Apple</Combobox.Item>
                </Combobox.List>
              </Combobox.Surface>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
    // From the keyboard: a modal combobox's cover, there as its press goes
    // down, would take that press's click
    open: async () => {
      byTestId('trigger')?.focus()
      await userEvent.keyboard('{ArrowDown}')
    },
  },
  CommandMenu: {
    render: (className) => (
      <CommandMenu.Root onOpenChange={record('menu')}>
        <CommandMenu.Trigger data-testid="trigger" style={TRIGGER}>
          Commands
        </CommandMenu.Trigger>
        <CommandMenu.Portal>
          <CommandMenu.Popup
            data-testid="popup"
            className={className}
            style={{ position: 'fixed', top: 120, left: 150, width: 200 }}
          >
            <CommandMenu.Surface>
              <CommandMenu.Input aria-label="Search" />
              <CommandMenu.List>
                <CommandMenu.Item value="apple">Apple</CommandMenu.Item>
              </CommandMenu.List>
            </CommandMenu.Surface>
          </CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>
    ),
    open: clickTrigger,
  },
}

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

/** Where a press on the page goes down: clear of the Dialog's popup. */
const PAGE = { x: 20, y: 600 }

/** The menu's cover, in its portal, if it's on the page. */
const menuCover = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      `[${LAYER_PORTAL}] [role="presentation"]`,
    ),
  ].find((element) => getComputedStyle(element).position === 'fixed') ?? null

/**
 * A person's mouse press at `point` (CDP, so trusted, hit-tested as one):
 * down now; `release()` lets it go. The page is in Vitest's frame, scaled.
 */
async function mouseDown(point: { x: number; y: number }) {
  const frame = window.frameElement?.getBoundingClientRect()
  const scale = frame ? frame.width / window.innerWidth : 1
  const at = {
    x: (frame?.left ?? 0) + point.x * scale,
    y: (frame?.top ?? 0) + point.y * scale,
  }
  const session = cdp()
  const mouse = (type: 'mousePressed' | 'mouseReleased') =>
    session.send('Input.dispatchMouseEvent', {
      type,
      ...at,
      button: 'left',
      clickCount: 1,
    })
  await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at })
  await mouse('mousePressed')
  return { release: () => mouse('mouseReleased') }
}

/**
 * A click at `point` on the page, its press and release back to back, as a
 * quick click's are (`mouseDown()` releases a round trip later, after a
 * popup with no exit has unmounted). `<body>` is found by a test id: Vitest
 * finds `document.body` by its text as the call starts, which an open
 * menu's live region marks for its first 200 ms (a word joiner), and a slow
 * runner's Playwright, looking after the mark was gone, found nothing and
 * waited out its timeout (UI-819). Its point a copy: Vitest scales the one
 * it's given in place, which moved `PAGE` a little more each case.
 */
async function clickPage(point: { x: number; y: number }) {
  document.body.setAttribute('data-testid', 'page')
  try {
    await userEvent.click(page.getByTestId('page'), {
      position: { ...point },
    })
  } finally {
    document.body.removeAttribute('data-testid')
  }
}

/** The menu in a modal Base UI Dialog, open, its popup's class given. */
async function openInDialog(menu: Menu, className: string) {
  const view = render(
    <div data-testid="app" style={{ height: 2000 }}>
      <style>{EXIT_STYLE}</style>
      <Dialog.Root defaultOpen onOpenChange={record('dialog')}>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="dialog"
            style={{
              position: 'fixed',
              top: 40,
              left: 5,
              width: 380,
              height: 300,
            }}
          >
            {menu.render(className)}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>,
  )
  await wait(100)
  await menu.open()
  await wait(150)
  expect(byTestId('popup')?.hasAttribute('data-open')).toBe(true)
  changes = []
  return view
}

describe('a modal menu in a modal Base UI Dialog: a press on the page closes the menu alone', () => {
  for (const [name, menu] of Object.entries(menus)) {
    for (const exits of [false, true]) {
      it(`${name}${exits ? ', its exit animated' : ''}`, async () => {
        changes = []
        const view = render(
          <div data-testid="app" style={{ height: 2000 }}>
            <style>{EXIT_STYLE}</style>
            <Dialog.Root defaultOpen onOpenChange={record('dialog')}>
              <Dialog.Portal>
                <Dialog.Popup
                  data-testid="dialog"
                  style={{
                    position: 'fixed',
                    top: 40,
                    left: 5,
                    width: 380,
                    height: 300,
                  }}
                >
                  {menu.render(exits ? 'exits' : '')}
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </div>,
        )
        await wait(100)
        await menu.open()
        await wait(150)
        expect(byTestId('popup')?.hasAttribute('data-open')).toBe(true)
        // The press goes down on the menu's cover, over the Dialog's
        expect(document.elementFromPoint(PAGE.x, PAGE.y)).toBe(menuCover())
        changes = []
        // Where its click lands, as it's dispatched
        let clicked = ''
        const onClick = (event: Event) => {
          const target = event.target as Element
          clicked =
            target === menuCover()
              ? 'the menu’s cover'
              : target === document.body
                ? 'body'
                : target.tagName.toLowerCase()
        }
        document.addEventListener('click', onClick, true)

        await clickPage(PAGE)
        await wait(50)
        document.removeEventListener('click', onClick, true)

        expect(changes).toEqual(['menu: false outside-press'])
        expect(byTestId('dialog')?.hasAttribute('data-open')).toBe(true)
        // Its click on its cover, not on `<body>`
        expect(clicked).toBe('the menu’s cover')
        if (exits) {
          // Still exiting, its cover inert once the press is over, as the
          // released tree's
          expect(byTestId('popup')?.hasAttribute('data-ending-style')).toBe(
            true,
          )
          expect(menuCover()?.inert).toBe(true)
        }
        await wait(exits ? 700 : 100)
        expect(byTestId('popup')).toBeNull()
        expect(byTestId('dialog')).not.toBeNull()
        view.unmount()
        await wait(100)
      })
    }
  }
})

// Only a person's press is followed: a script's events land where it sends
// them, so its press closes the menu and the cover goes inert at once, as
// before (a press by another button: `context-menu/root/*` pin a second
// right-click reopening the menu under the cover)
it('a script’s press on the cover: the menu closes, its cover inert at once', async () => {
  changes = []
  const view = render(
    <div data-testid="app">
      <style>{EXIT_STYLE}</style>
      {menus.DropdownMenu?.render('exits')}
    </div>,
  )
  await wait(100)
  await menus.DropdownMenu?.open()
  await wait(150)
  changes = []
  menuCover()?.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
    }),
  )
  await wait(50)

  expect(changes).toEqual(['menu: false outside-press'])
  expect(byTestId('popup')?.hasAttribute('data-ending-style')).toBe(true)
  expect(menuCover()?.inert).toBe(true)
  await wait(700)
  view.unmount()
})

// A press held long, its popup still exiting as it's released: the press
// has its cover, however long it's held (no timeout; a press gets its
// release wherever it ends, by the pointer's implicit capture). The released
// tree's value, a press held 2.5 s in a 3 s exit (CDP): the Dialog open.
describe('a modal menu in a modal Base UI Dialog, a press on the page held 2.5 s, its exit 3 s: the menu closes alone', () => {
  for (const [name, menu] of Object.entries(menus)) {
    it(name, async () => {
      const view = await openInDialog(menu, 'exits-long')
      let clicked = ''
      const onClick = (event: Event) => {
        clicked = event.target === menuCover() ? 'the menu’s cover' : 'other'
      }
      document.addEventListener('click', onClick, true)

      const press = await mouseDown(PAGE)
      await wait(2500)
      expect(byTestId('popup')?.hasAttribute('data-ending-style')).toBe(true)
      expect(menuCover()?.inert).toBe(false)
      await press.release()
      await wait(50)
      document.removeEventListener('click', onClick, true)

      expect(changes).toEqual(['menu: false outside-press'])
      expect(clicked).toBe('the menu’s cover')
      expect(byTestId('dialog')?.hasAttribute('data-open')).toBe(true)
      expect(menuCover()?.inert).toBe(true)
      view.unmount()
      await wait(100)
    }, 20_000)
  }
})

// The page hidden mid-press (another tab): the press is over, its cover
// inert at once
it('a press held as the page is hidden: its cover inert at once', async () => {
  const view = await openInDialog(menus.DropdownMenu as Menu, 'exits-long')
  const press = await mouseDown(PAGE)
  await wait(100)
  expect(menuCover()?.inert).toBe(false)

  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'hidden',
  })
  try {
    document.dispatchEvent(new Event('visibilitychange'))
    await wait(50)
    expect(menuCover()?.inert).toBe(true)
  } finally {
    delete (document as { visibilityState?: unknown }).visibilityState
  }
  await press.release()
  await wait(50)
  expect(document.visibilityState).toBe('visible')
  view.unmount()
  await wait(100)
}, 20_000)
