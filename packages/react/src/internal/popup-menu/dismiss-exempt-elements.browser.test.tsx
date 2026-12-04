import { act, render, screen } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'

// A root's `getDismissExemptElements`: a press on, or focus moving to, an
// element it returns doesn't close the menu or its submenus (UI-812)

interface RootProps {
  onOpenChange: (open: boolean, details: { reason: string }) => void
  getDismissExemptElements: () => ReadonlyArray<Element | null>
  children: React.ReactNode
}

const place = (top: number) => ({ position: 'fixed', top, left: 20 }) as const

const MEMBERS = [
  {
    name: 'DropdownMenu',
    parts: DropdownMenu,
    Root: (props: RootProps) => (
      <DropdownMenu.Root defaultOpen modal={false} {...props}>
        <DropdownMenu.Trigger style={place(20)}>Open</DropdownMenu.Trigger>
        {props.children}
      </DropdownMenu.Root>
    ),
  },
  {
    name: 'ContextMenu',
    parts: ContextMenu,
    Root: (props: RootProps) => (
      <ContextMenu.Root defaultOpen modal={false} {...props} />
    ),
  },
]
type Member = (typeof MEMBERS)[number]

let changes: string[] = []

/**
 * Outside the menu: a button it exempts, a toolbar it exempts whose press
 * moves focus to an input (as a format toolbar does), one input it exempts
 * and one it doesn't, and a button it doesn't exempt.
 */
function Page(props: {
  member: Member
  focusOnPress: 'exempt-input' | 'outside-input'
}) {
  const { Root, parts: Menu } = props.member
  return (
    <>
      <button type="button" data-testid="exempt" style={place(400)}>
        exempt
      </button>
      <div
        role="toolbar"
        data-testid="toolbar"
        style={{ ...place(440), width: 80, height: 24 }}
        onMouseDown={(event) => {
          event.preventDefault()
          screen.getByTestId(props.focusOnPress).focus()
        }}
      />
      <input data-testid="exempt-input" style={place(480)} />
      <input data-testid="outside-input" style={place(520)} />
      <button type="button" data-testid="outside" style={place(560)}>
        outside
      </button>
      <Root
        onOpenChange={(open, details) =>
          changes.push(`menu: ${open} ${details.reason}`)
        }
        getDismissExemptElements={() => [
          screen.queryByTestId('exempt'),
          screen.queryByTestId('toolbar'),
          screen.queryByTestId('exempt-input'),
        ]}
      >
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Surface>
                <Menu.List>
                  <Menu.Item>A</Menu.Item>
                  <Menu.Submenu
                    defaultOpen
                    onOpenChange={(open, details) =>
                      changes.push(`submenu: ${open} ${details.reason}`)
                    }
                  >
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner>
                        <Menu.Popup data-testid="submenu-popup">
                          <Menu.Surface>
                            <Menu.List>
                              <Menu.Item>B</Menu.Item>
                            </Menu.List>
                          </Menu.Surface>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.Submenu>
                </Menu.List>
              </Menu.Surface>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Root>
    </>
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

const isOpen = (id: string) =>
  screen.queryByTestId(id)?.hasAttribute('data-open') ?? false

/**
 * Opens the menu and its submenu, focus in the submenu, then presses on
 * `id`: where focus is after, whether each is still open, and the changes
 * they reported.
 */
async function pressOn(
  member: Member,
  id: 'exempt' | 'toolbar' | 'outside',
  focusOnPress: 'exempt-input' | 'outside-input' = 'exempt-input',
) {
  changes = []
  await resetBrowserPointer()
  const view = render(<Page member={member} focusOnPress={focusOnPress} />)
  await settle()
  const submenu = screen.getByTestId('submenu-popup')
  act(() => submenu.focus())
  await settle()
  expect(submenu).toContainElement(document.activeElement as HTMLElement)
  expect([isOpen('popup'), isOpen('submenu-popup')]).toEqual([true, true])

  await userEvent.click(screen.getByTestId(id))
  await settle()
  const result = {
    focused: document.activeElement?.getAttribute('data-testid'),
    open: [isOpen('popup'), isOpen('submenu-popup')],
    changes: [...changes],
  }
  view.unmount()
  await settle()
  return result
}

describe.each(MEMBERS)('$name.Root getDismissExemptElements', (member) => {
  it('keeps the menu and its submenu open on a press on an exempt element', async () => {
    expect(await pressOn(member, 'exempt')).toEqual({
      focused: 'exempt',
      open: [true, true],
      changes: [],
    })
  })

  // Focus leaving the popup dismisses it only under a press outside it (a
  // script's move alone doesn't): the toolbar's press, exempt itself,
  // moves it
  it('keeps the menu and its submenu open as focus moves to an exempt element', async () => {
    expect(await pressOn(member, 'toolbar', 'exempt-input')).toEqual({
      focused: 'exempt-input',
      open: [true, true],
      changes: [],
    })
  })

  it('closes the menu and its submenu as focus moves to any other element', async () => {
    expect(await pressOn(member, 'toolbar', 'outside-input')).toEqual({
      focused: 'outside-input',
      open: [false, false],
      changes: ['menu: false focus-out', 'submenu: false focus-out'],
    })
  })

  it('closes the menu and its submenu on a press on any other element', async () => {
    expect(await pressOn(member, 'outside')).toEqual({
      focused: 'outside',
      open: [false, false],
      changes: ['menu: false outside-press', 'submenu: false outside-press'],
    })
  })
})
