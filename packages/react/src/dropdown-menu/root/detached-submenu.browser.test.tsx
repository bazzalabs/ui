import { Menu } from '@base-ui/react/menu'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../index.js'

// ============================================================================
// Detached triggers and the menu's submenus (UI-786 r1) against Base UI's
// `Menu` with its handle (`Menu.createHandle()`): not modal, open from one
// detached trigger with a submenu open, a click on another moves the menu
// and closes the submenu. Base UI's premise first, then ours must match.
// ============================================================================

let changes: string[] = []

const record =
  (name: string) => (open: boolean, details: { reason: string }) => {
    changes.push(`${name}: ${open} ${details.reason}`)
  }

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

const page = (
  trigger: (id: string) => React.ReactNode,
  root: React.ReactNode,
) => (
  <div style={{ display: 'flex', gap: 120, padding: '100px 20px' }}>
    {trigger('first')}
    {trigger('second')}
    {root}
  </div>
)

function Base() {
  const [handle] = React.useState(() => Menu.createHandle())
  return page(
    (id) => (
      <Menu.Trigger handle={handle} id={id} data-testid={id}>
        {id}
      </Menu.Trigger>
    ),
    <Menu.Root handle={handle} modal={false} onOpenChange={record('root')}>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="popup">
            <Menu.Item>a</Menu.Item>
            <Menu.SubmenuRoot onOpenChange={record('submenu')}>
              <Menu.SubmenuTrigger data-testid="more">more</Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup data-testid="submenu">
                    <Menu.Item>c</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>,
  )
}

function Ours() {
  const [handle] = React.useState(() => DropdownMenu.createHandle())
  return page(
    (id) => (
      <DropdownMenu.Trigger handle={handle} id={id} data-testid={id}>
        {id}
      </DropdownMenu.Trigger>
    ),
    <DropdownMenu.Root
      handle={handle}
      modal={false}
      onOpenChange={record('root')}
    >
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.Item>a</DropdownMenu.Item>
                <DropdownMenu.Submenu onOpenChange={record('submenu')}>
                  <DropdownMenu.SubmenuTrigger data-testid="more">
                    more
                  </DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Positioner>
                      <DropdownMenu.Popup data-testid="submenu">
                        <DropdownMenu.Surface>
                          <DropdownMenu.List>
                            <DropdownMenu.Item>c</DropdownMenu.Item>
                          </DropdownMenu.List>
                        </DropdownMenu.Surface>
                      </DropdownMenu.Popup>
                    </DropdownMenu.Positioner>
                  </DropdownMenu.Portal>
                </DropdownMenu.Submenu>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>,
  )
}

const settle = () =>
  act(async () => {
    for (let index = 0; index < 3; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

/** Which trigger the popup is open from, and whether the submenu is open. */
function sample() {
  const expanded = ['first', 'second'].filter(
    (id) => byTestId(id)?.getAttribute('aria-expanded') === 'true',
  )
  return {
    popup: byTestId('popup') ? 'open' : 'closed',
    from: expanded.join(',') || null,
    submenu: byTestId('submenu') ? 'open' : 'closed',
  }
}

/**
 * The keys that open the submenu from the keyboard, so the pointer leaving
 * for the other trigger doesn't close it: Base UI's Menu highlights nothing
 * as a click opens it, our List its first row.
 */
const OPEN_SUBMENU = {
  base: '{ArrowDown}{ArrowDown}{ArrowRight}',
  ours: '{ArrowDown}{ArrowRight}',
}

async function run(Page: React.ComponentType, keys: string) {
  changes = []
  await resetBrowserPointer()
  const view = render(<Page />)
  await settle()
  const samples: Record<string, ReturnType<typeof sample>> = {}
  await userEvent.click(byTestId('first') as Element)
  await settle()
  await userEvent.keyboard(keys)
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)))
  await settle()
  samples['submenu opened'] = sample()
  await userEvent.click(byTestId('second') as Element)
  await settle()
  samples['second clicked'] = sample()
  view.unmount()
  await settle()
  return { samples, changes: [...changes] }
}

describe('a move to another detached trigger against Base UI’s Menu', () => {
  it('not modal, open from one with a submenu open: a click on another moves it, and the submenu closes', async () => {
    const base = await run(Base, OPEN_SUBMENU.base)
    expect(base.samples).toEqual({
      'submenu opened': { popup: 'open', from: 'first', submenu: 'open' },
      'second clicked': { popup: 'open', from: 'second', submenu: 'closed' },
    })
    expect(base.changes).toEqual([
      'root: true trigger-press',
      'submenu: true list-navigation',
      'submenu: false outside-press',
      'root: true trigger-press',
    ])
    const ours = await run(Ours, OPEN_SUBMENU.ours)
    expect(ours.samples).toEqual(base.samples)
    // The submenu's close is reported as the focus moving out of it (the
    // press's focus move comes first: a submenu's layer takes a press
    // outside on its click), where Base UI's Menu reports the press; the
    // same with a second trigger in the root
    expect(ours.changes).toEqual([
      'root: true trigger-press',
      'submenu: true list-navigation',
      'submenu: false focus-out',
      'root: true trigger-press',
    ])
  })
})

// A root's `disabled` reaches its detached triggers, as Base UI's Menu's
// does: the trigger renders disabled, and a press on it opens nothing
describe('a disabled root’s detached trigger against Base UI’s Menu', () => {
  function BaseDisabled() {
    const [handle] = React.useState(() => Menu.createHandle())
    return page(
      (id) => (
        <Menu.Trigger handle={handle} id={id} data-testid={id}>
          {id}
        </Menu.Trigger>
      ),
      <Menu.Root handle={handle} disabled onOpenChange={record('root')}>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>a</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>,
    )
  }

  function OursDisabled() {
    const [handle] = React.useState(() => DropdownMenu.createHandle())
    return page(
      (id) => (
        <DropdownMenu.Trigger handle={handle} id={id} data-testid={id}>
          {id}
        </DropdownMenu.Trigger>
      ),
      <DropdownMenu.Root handle={handle} disabled onOpenChange={record('root')}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>a</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
  }

  async function pressed(Page: React.ComponentType) {
    changes = []
    await resetBrowserPointer()
    const view = render(<Page />)
    await settle()
    const trigger = byTestId('first') as HTMLElement
    const attributes = {
      disabled: trigger.hasAttribute('disabled'),
      'data-disabled': trigger.hasAttribute('data-disabled'),
    }
    await userEvent.click(trigger, { force: true })
    await settle()
    const result = { attributes, ...sample(), changes: [...changes] }
    view.unmount()
    await settle()
    return result
  }

  it('renders the detached trigger disabled, and a press on it opens nothing', async () => {
    const base = await pressed(BaseDisabled)
    expect(base).toEqual({
      attributes: { disabled: true, 'data-disabled': true },
      popup: 'closed',
      from: null,
      submenu: 'closed',
      changes: [],
    })
    expect(await pressed(OursDisabled)).toEqual(base)
  })
})

// A submenu's open changes carry its trigger's element, whatever made them
// (a hover, its leave, a key), as Base UI's Menu reports its
// `SubmenuTrigger`; ContextMenu's submenus too
describe('a submenu’s open changes name its trigger, as Base UI’s Menu’s', () => {
  let submenuChanges: string[] = []
  const recordSubmenu = (
    open: boolean,
    details: { reason: string; trigger?: Element | undefined },
  ) => {
    const trigger = details.trigger
    submenuChanges.push(
      `${open} ${details.reason} ${
        trigger === undefined
          ? 'none'
          : trigger === byTestId('more')
            ? 'its trigger'
            : 'another'
      }`,
    )
  }

  function BaseMenu() {
    return (
      <Menu.Root modal={false}>
        <Menu.Trigger data-testid="first">first</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item data-testid="a">a</Menu.Item>
              <Menu.SubmenuRoot onOpenChange={recordSubmenu}>
                <Menu.SubmenuTrigger data-testid="more">
                  more
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu">
                      <Menu.Item>c</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    )
  }

  const ourSubmenu = (Parts: typeof DropdownMenu | typeof ContextMenu) => (
    <Parts.Submenu onOpenChange={recordSubmenu}>
      <Parts.SubmenuTrigger data-testid="more">more</Parts.SubmenuTrigger>
      <Parts.Portal>
        <Parts.Positioner>
          <Parts.Popup data-testid="submenu">
            <Parts.Surface>
              <Parts.List>
                <Parts.Item>c</Parts.Item>
              </Parts.List>
            </Parts.Surface>
          </Parts.Popup>
        </Parts.Positioner>
      </Parts.Portal>
    </Parts.Submenu>
  )

  function OurDropdownMenu() {
    return (
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger data-testid="first">first</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item data-testid="a">a</DropdownMenu.Item>
                  {ourSubmenu(DropdownMenu)}
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  function OurContextMenu() {
    return (
      <ContextMenu.Root modal={false}>
        <ContextMenu.Trigger
          data-testid="first"
          style={{ display: 'block', width: 200, height: 100 }}
        >
          first
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup data-testid="popup">
              <ContextMenu.Surface>
                <ContextMenu.List>
                  <ContextMenu.Item data-testid="a">a</ContextMenu.Item>
                  {ourSubmenu(ContextMenu)}
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  }

  const wait = (ms: number) =>
    act(() => new Promise((resolve) => setTimeout(resolve, ms)))

  /** A hover opens it, a hover on a row beside it closes it; then keys. */
  async function run(
    Page: React.ComponentType,
    open: () => Promise<unknown>,
    keys: { open: string; close: string },
  ) {
    submenuChanges = []
    await resetBrowserPointer()
    const view = render(<Page />)
    await settle()
    await open()
    await wait(150)
    await userEvent.hover(byTestId('more') as Element)
    await wait(300)
    await userEvent.hover(byTestId('a') as Element)
    await wait(300)
    await userEvent.keyboard(keys.open)
    await wait(300)

    await userEvent.keyboard(keys.close)
    await wait(300)
    const result = [...submenuChanges]
    view.unmount()
    await settle()
    return result
  }

  it('names it on a hover’s open and close, and a key’s', async () => {
    const click = () => userEvent.click(byTestId('first') as Element)
    // Base UI's Menu leaves focus on its popup, no row highlighted, as
    // the pointer leaves for a row; our List highlights the row under it
    const base = await run(BaseMenu, click, {
      open: '{ArrowDown}{ArrowDown}{ArrowRight}',
      close: '{ArrowLeft}',
    })
    expect(base).toEqual([
      'true trigger-hover its trigger',
      'false trigger-hover its trigger',
      'true list-navigation its trigger',
      'false list-navigation its trigger',
    ])
    const keys = { open: '{ArrowDown}{ArrowRight}', close: '{ArrowLeft}' }
    expect(await run(OurDropdownMenu, click, keys)).toEqual(base)
    const contextClick = () =>
      userEvent.click(byTestId('first') as Element, {
        button: 'right',
        position: { x: 20, y: 20 },
      })
    expect(await run(OurContextMenu, contextClick, keys)).toEqual(base)
  })
})
