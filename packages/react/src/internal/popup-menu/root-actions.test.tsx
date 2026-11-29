import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { Combobox } from '../../combobox/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import type { PopupMenuRootActions } from './index.js'

// Every menu root with an `actionsRef` hands it the same actions (the shared
// menu root setup, `useMenuRoot`): `close`, and `setDisabled`, which keeps
// the open menu from Escape until it's undone. (`unmount` completes a close
// Base UI waits on, which jsdom never makes it wait for.)

type Fixture = (props: {
  actionsRef: React.RefObject<PopupMenuRootActions | null>
}) => React.ReactElement

const members: Array<[string, Fixture]> = [
  [
    'DropdownMenu',
    ({ actionsRef }) => (
      <DropdownMenu.Root defaultOpen actionsRef={actionsRef}>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    ),
  ],
  [
    'ContextMenu',
    ({ actionsRef }) => (
      <ContextMenu.Root defaultOpen actionsRef={actionsRef}>
        <ContextMenu.Trigger>Area</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup data-testid="popup">
              <ContextMenu.Surface>
                <ContextMenu.List>
                  <ContextMenu.Item value="a">A</ContextMenu.Item>
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    ),
  ],
  [
    'Select',
    ({ actionsRef }) => (
      <Select.Root defaultOpen actionsRef={actionsRef}>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.Surface>
                <Select.List>
                  <Select.Item value="a">A</Select.Item>
                </Select.List>
              </Select.Surface>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ),
  ],
  [
    'Combobox',
    ({ actionsRef }) => (
      <Combobox.Root defaultOpen actionsRef={actionsRef}>
        <Combobox.Input aria-label="Pick" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.Surface>
                <Combobox.List>
                  <Combobox.Item value="a">A</Combobox.Item>
                </Combobox.List>
              </Combobox.Surface>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
  ],
]

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })

function renderMember(Member: Fixture) {
  const actionsRef = React.createRef<PopupMenuRootActions>()
  render(<Member actionsRef={actionsRef} />)
  const actions = () => {
    if (!actionsRef.current) throw new Error('no actions')
    return actionsRef.current
  }
  return actions
}

const isOpen = () =>
  screen.queryByTestId('popup')?.getAttribute('data-open') != null

describe.each(members)("%s.Root's actionsRef", (_, Member) => {
  it('closes the menu', async () => {
    const actions = renderMember(Member)
    await settle()
    expect(isOpen()).toBe(true)

    act(() => actions().close())
    await settle()

    expect(isOpen()).toBe(false)
  })

  it('keeps the menu from Escape while disabled, until enabled again', async () => {
    const actions = renderMember(Member)
    await settle()

    act(() => actions().setDisabled(true))
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })
    await settle()
    expect(isOpen()).toBe(true)

    act(() => actions().setDisabled(false))
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })
    await settle()
    expect(isOpen()).toBe(false)
  })
})
