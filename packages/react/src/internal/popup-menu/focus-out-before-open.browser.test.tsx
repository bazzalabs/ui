import { act, render, screen, waitFor } from '@testing-library/react'
import type * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { Combobox } from '../../combobox/index.js'
import { CommandMenu } from '../../command-menu/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { SuggestionMenu } from '../../suggestion-menu/index.js'
import { domLayerEnvironment } from './layer/dom-environment.js'

// Focus leaving a popup while a pointer is held down outside it (Base UI's
// focus manager reads only that move as leaving: a script's alone doesn't)
// closes it with `focus-out`, modal or not, as Base UI 1.8.0's `Popover`
// with no `Close` part, `Menu` and `Select` do: none of them hands its
// focus manager `modal`. Its one exception: focus going back to the element
// that had it as the latest popup opened (`getPreviouslyFocusedElement`),
// which leaves it open. Ship annotating over a menu in a dialog moves focus
// back to the dialog's field that way. A trapping dialog never closes on a
// focus move; a combobox closes on its input's blur whatever had focus.

let changes: string[] = []
const record = (open: boolean, details: { reason: string }) => {
  changes.push(`${open} ${details.reason}`)
}

afterEach(() => {
  changes = []
  // Lift the pointer a test held down
  for (const element of document.querySelectorAll('[data-testid="press"]')) {
    element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  }
})

const sleep = (ms = 120) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

/**
 * The page around a menu: `message`, focused before it opens; `other`,
 * another field; and `press`, where a pointer is held down outside it, its
 * press stopped before its target (no outside press, as Ship's annotation
 * overlay takes it).
 */
function Page(props: { children: React.ReactNode }) {
  const stop = (event: React.SyntheticEvent) => event.stopPropagation()
  return (
    <>
      <textarea data-testid="message" aria-label="Message" />
      <button type="button" data-testid="other">
        other
      </button>
      <div
        data-testid="press"
        style={{ position: 'fixed', top: 400, left: 400, zIndex: 100 }}
        onPointerDownCapture={stop}
        onMouseDownCapture={stop}
      >
        press
      </div>
      {props.children}
    </>
  )
}

const message = () => screen.getByTestId('message')

/**
 * Focus on `message`, then the menu opened by a script, moving no focus,
 * until focus is in its popup.
 */
async function openFromMessage(open: () => void) {
  act(() => message().focus())
  act(open)
  await waitFor(() =>
    expect(screen.getByTestId('popup')).toContainElement(
      document.activeElement as HTMLElement,
    ),
  )
  changes = []
}

/** A pointer held down outside, then focus moved by a script. */
async function moveFocusPressed(to: 'message' | 'other') {
  act(() => {
    screen.getByTestId('press').dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        isPrimary: true,
      }),
    )
  })
  act(() => screen.getByTestId(to).focus())
  await sleep()
}

type Modal = boolean | 'trap-focus'

function Dropdown(props: { modal: Modal; submenu?: boolean }) {
  return (
    <DropdownMenu.Root modal={props.modal} onOpenChange={record}>
      <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List data-testid="list">
                <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                {props.submenu && (
                  <DropdownMenu.Submenu
                    onOpenChange={(open, details) =>
                      record(open, { reason: `submenu ${details.reason}` })
                    }
                  >
                    <DropdownMenu.SubmenuTrigger value="more">
                      More
                    </DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Positioner>
                        <DropdownMenu.Popup data-testid="submenu">
                          <DropdownMenu.Surface>
                            <DropdownMenu.List data-testid="submenu-list">
                              <DropdownMenu.Item value="b">B</DropdownMenu.Item>
                            </DropdownMenu.List>
                          </DropdownMenu.Surface>
                        </DropdownMenu.Popup>
                      </DropdownMenu.Positioner>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Submenu>
                )}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function Context(props: { modal: boolean }) {
  return (
    <ContextMenu.Root modal={props.modal} onOpenChange={record}>
      <ContextMenu.Trigger
        data-testid="trigger"
        style={{ width: 100, height: 100 }}
      />
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup data-testid="popup">
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.Item>A</ContextMenu.Item>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

function SelectMenu(props: { modal: Modal }) {
  return (
    <Select.Root modal={props.modal} onOpenChange={record}>
      <Select.Trigger data-testid="trigger">
        <Select.Value placeholder="Fruit" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup data-testid="popup">
            <Select.Surface>
              <Select.List>
                <Select.Item value="apple">Apple</Select.Item>
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

function Command(props: { modal: Modal }) {
  return (
    <CommandMenu.Root modal={props.modal} onOpenChange={record}>
      <CommandMenu.Trigger data-testid="trigger">Open</CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Popup data-testid="popup">
          <CommandMenu.Surface>
            <CommandMenu.Input aria-label="Search" />
            <CommandMenu.List>
              <CommandMenu.Item value="a">A</CommandMenu.Item>
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

const contextMenuAt = (element: HTMLElement) => {
  const rect = element.getBoundingClientRect()
  element.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: rect.left + 10,
      clientY: rect.top + 10,
    }),
  )
}

const popup = () => screen.queryByTestId('popup')

/** A member opened from its trigger by a script, focus on `message`. */
const members: Array<{
  name: string
  modals: readonly Modal[]
  render: (modal: Modal) => React.ReactNode
  open: () => void
}> = [
  {
    name: 'DropdownMenu',
    modals: [true, false, 'trap-focus'],
    render: (modal) => <Dropdown modal={modal} />,
    open: () => screen.getByTestId('trigger').click(),
  },
  {
    name: 'ContextMenu',
    modals: [true, false],
    render: (modal) => <Context modal={modal === true} />,
    open: () => contextMenuAt(screen.getByTestId('trigger')),
  },
  {
    name: 'Select',
    modals: [true, false, 'trap-focus'],
    render: (modal) => <SelectMenu modal={modal} />,
    open: () => screen.getByTestId('trigger').click(),
  },
]

for (const member of members) {
  describe(`${member.name}: focus leaving it under a pointer held outside`, () => {
    for (const modal of member.modals) {
      it(`modal=${modal}: back to the element focused before it opened, it stays open`, async () => {
        render(<Page>{member.render(modal)}</Page>)
        await openFromMessage(member.open)
        expect(popup()).not.toBeNull()

        await moveFocusPressed('message')

        expect(changes).toEqual([])
        expect(popup()).not.toBeNull()
      })

      it(`modal=${modal}: to another element, it closes, as before`, async () => {
        render(<Page>{member.render(modal)}</Page>)
        await openFromMessage(member.open)

        await moveFocusPressed('other')

        expect(changes).toEqual(['false outside-press'])
        expect(popup()).toBeNull()
      })
    }
  })
}

describe('DropdownMenu submenus: focus leaving one under a pointer held outside', () => {
  // The latest popup to open is the submenu, opened with focus on its
  // root's List: the element focused before the root opened is no longer
  // the one Base UI's stack has last
  for (const modal of [true, false]) {
    it(`modal=${modal}: to the element focused before the root opened, the tree closes, as before`, async () => {
      render(
        <Page>
          <Dropdown modal={modal} submenu />
        </Page>,
      )
      await openFromMessage(() => screen.getByTestId('trigger').click())
      await userEvent.keyboard('{ArrowDown}')
      await userEvent.keyboard('{ArrowRight}')
      await sleep()
      expect(document.activeElement).toBe(screen.getByTestId('submenu-list'))
      changes = []

      await moveFocusPressed('message')

      expect(changes).toEqual([
        'false outside-press',
        'false submenu outside-press',
      ])
      expect(popup()).toBeNull()
    })

    it(`modal=${modal}: to its root's popup, both stay open`, async () => {
      render(
        <Page>
          <Dropdown modal={modal} submenu />
        </Page>,
      )
      await openFromMessage(() => screen.getByTestId('trigger').click())
      await userEvent.keyboard('{ArrowDown}')
      await userEvent.keyboard('{ArrowRight}')
      await sleep()
      changes = []

      act(() => {
        screen
          .getByTestId('press')
          .dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, button: 0 }),
          )
      })
      act(() => screen.getByTestId('list').focus())
      await sleep()

      expect(changes).toEqual([])
      expect(screen.queryByTestId('submenu')).not.toBeNull()
    })
  }
})

describe('CommandMenu: focus leaving its dialog under a pointer held outside', () => {
  // A trapping dialog (`modal`, `'trap-focus'`) never closes on a focus
  // move, as Base UI's modal Dialog; one that doesn't trap is a popover's
  for (const modal of [true, 'trap-focus'] as const) {
    it(`modal=${modal}: it stays open, wherever focus goes`, async () => {
      render(
        <Page>
          <Command modal={modal} />
        </Page>,
      )
      await openFromMessage(() => screen.getByTestId('trigger').click())

      await moveFocusPressed('other')
      await moveFocusPressed('message')

      expect(changes).toEqual([])
      expect(popup()).not.toBeNull()
    })
  }

  it('modal=false: back to the element focused before it opened, it stays open', async () => {
    render(
      <Page>
        <Command modal={false} />
      </Page>,
    )
    await openFromMessage(() => screen.getByTestId('trigger').click())

    await moveFocusPressed('message')

    expect(changes).toEqual([])
    expect(popup()).not.toBeNull()
  })

  it('modal=false: to another element, it closes, as before', async () => {
    render(
      <Page>
        <Command modal={false} />
      </Page>,
    )
    await openFromMessage(() => screen.getByTestId('trigger').click())

    await moveFocusPressed('other')

    expect(changes).toEqual(['false outside-press'])
    expect(popup()).toBeNull()
  })
})

describe('Combobox: focus leaving its input', () => {
  // Its input's own blur closes it, modal or not, whatever had focus as it
  // opened: Base UI's untrapped typeable combobox closes "regardless of the
  // previously focused element"
  function Fruit(props: { modal: boolean; shown: boolean }) {
    return (
      <Page>
        {props.shown && (
          <Combobox.Root modal={props.modal} defaultOpen onOpenChange={record}>
            <Combobox.Input aria-label="Fruit" data-testid="input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup data-testid="popup">
                  <Combobox.Surface>
                    <Combobox.List>
                      <Combobox.Item value="apple">Apple</Combobox.Item>
                    </Combobox.List>
                  </Combobox.Surface>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        )}
      </Page>
    )
  }

  for (const modal of [true, false]) {
    for (const to of ['message', 'other'] as const) {
      it(`modal=${modal}: to ${to}, it closes, as before`, async () => {
        // Opened with focus on `message`: the element focused before it
        // opened, as the layer remembers it
        const view = render(<Fruit modal={modal} shown={false} />)
        act(() => message().focus())
        view.rerender(<Fruit modal={modal} shown />)
        await sleep()
        expect(popup()).not.toBeNull()
        expect(domLayerEnvironment(document).lastFocused()).toBe(message())
        act(() => screen.getByTestId('input').focus())
        await sleep()
        expect(popup()).not.toBeNull()
        changes = []

        act(() => screen.getByTestId(to).focus())
        await sleep()

        expect(changes).toEqual(['false focus-out'])
        expect(popup()).toBeNull()
      })
    }
  }
})

describe('SuggestionMenu: focus leaving its host', () => {
  // Never modal: its host's own rule decides focus leaving
  it('closes, as before', async () => {
    const menu = SuggestionMenu.createHandle()
    render(
      <Page>
        <input aria-label="host" data-testid="host" />
        <SuggestionMenu.Root handle={menu} onOpenChange={record}>
          <SuggestionMenu.Portal>
            <SuggestionMenu.Positioner>
              <SuggestionMenu.Popup
                data-testid="popup"
                style={{ width: 160, height: 96 }}
              >
                <SuggestionMenu.Surface content={[]}>
                  <SuggestionMenu.List />
                </SuggestionMenu.Surface>
              </SuggestionMenu.Popup>
            </SuggestionMenu.Positioner>
          </SuggestionMenu.Portal>
        </SuggestionMenu.Root>
      </Page>,
    )
    const host = screen.getByTestId('host')
    act(() => {
      menu.attach(host)
      host.focus()
    })
    act(() =>
      menu.update({ query: '', anchor: () => new DOMRect(10, 20, 0, 16) }),
    )
    await sleep()
    expect(popup()).not.toBeNull()
    changes = []

    act(() => message().focus())
    await sleep()

    expect(changes).toEqual(['false focus-out'])
  })
})
