import { render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { CommandMenu } from '../../command-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'

// Where today's members return focus once they close, pinned before they
// move onto the layer stack's focus handling (UI-699, UI-700)

describe('focus return', () => {
  it('DropdownMenu: Escape returns focus to the trigger', async () => {
    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List data-testid="list">
                  <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('list')).toHaveFocus())

    await userEvent.keyboard('{Escape}')

    await waitFor(() =>
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(screen.getByTestId('trigger')).toHaveFocus())
  })

  it('DropdownMenu: opened by a hover, Escape returns focus to the trigger', async () => {
    render(
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger data-testid="trigger" openOnHover delay={0}>
          Open
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List data-testid="list">
                  <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await userEvent.hover(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    expect(screen.getByTestId('trigger')).not.toHaveFocus()

    await userEvent.keyboard('{Escape}')

    await waitFor(() =>
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(screen.getByTestId('trigger')).toHaveFocus())
  })

  it('CommandMenu: Escape returns focus to what opened it', async () => {
    function Menu() {
      const [open, setOpen] = React.useState(false)
      return (
        <>
          <button
            type="button"
            data-testid="opener"
            onClick={() => setOpen(true)}
          >
            Search
          </button>
          <CommandMenu.Root open={open} onOpenChange={setOpen}>
            <CommandMenu.Portal>
              <CommandMenu.Popup data-testid="popup">
                <CommandMenu.Surface>
                  <CommandMenu.Input aria-label="Search" data-testid="input" />
                  <CommandMenu.List>
                    <CommandMenu.Item value="first">First</CommandMenu.Item>
                  </CommandMenu.List>
                </CommandMenu.Surface>
              </CommandMenu.Popup>
            </CommandMenu.Portal>
          </CommandMenu.Root>
        </>
      )
    }
    render(<Menu />)
    await userEvent.click(screen.getByTestId('opener'))
    await waitFor(() => expect(screen.getByTestId('input')).toHaveFocus())

    await userEvent.keyboard('{Escape}')

    await waitFor(() =>
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(screen.getByTestId('opener')).toHaveFocus())
  })
})
