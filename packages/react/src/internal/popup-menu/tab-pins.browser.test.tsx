import { act, render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { Combobox } from '../../combobox/index.js'
import { CommandMenu } from '../../command-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'

// Where Tab and Shift+Tab take focus from today's open members, and whether
// they close, pinned before they move onto the layer stack's focus guards
// (UI-699, UI-700). Each member sits between a button before it and one
// after it.

const sleep = (ms = 100) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

function Page(props: { children: React.ReactNode }) {
  return (
    <>
      <button type="button" data-testid="before">
        before
      </button>
      {props.children}
      <button type="button" data-testid="after">
        after
      </button>
    </>
  )
}

const focused = () =>
  document.activeElement?.getAttribute('data-testid') ??
  document.activeElement?.tagName

const reasons = (spy: ReturnType<typeof vi.fn>) =>
  spy.mock.calls.map(([open, details]) => [open, details.reason])

const TAB = '{Tab}'
const SHIFT_TAB = '{Shift>}{Tab}{/Shift}'

describe('Tab out of a non-modal DropdownMenu (its own Tab handling)', () => {
  for (const [key, to] of [
    [TAB, 'after'],
    [SHIFT_TAB, 'before'],
  ] as const) {
    it(`${key === TAB ? 'Tab' : 'Shift+Tab'} closes it with focus-out, focus to the button ${to} it`, async () => {
      const onOpenChange = vi.fn()
      render(
        <Page>
          <DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>
            <DropdownMenu.Trigger data-testid="trigger">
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
          </DropdownMenu.Root>
        </Page>,
      )
      await userEvent.click(screen.getByTestId('trigger'))
      await waitFor(() => expect(screen.getByTestId('list')).toHaveFocus())

      await userEvent.keyboard(key)
      await sleep()

      expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
      expect(focused()).toBe(to)
      expect(reasons(onOpenChange).at(-1)).toEqual([false, 'focus-out'])
    })
  }
})

describe('Tab out of a Select', () => {
  function Fruit(props: { onOpenChange: ReturnType<typeof vi.fn> }) {
    return (
      <Page>
        <Select.Root onOpenChange={props.onOpenChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value placeholder="Fruit" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Surface>
                  <Select.List data-testid="list">
                    <Select.Item value="apple">Apple</Select.Item>
                  </Select.List>
                </Select.Surface>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Page>
    )
  }

  it('Tab closes it with focus-out, focus to the button after it', async () => {
    const onOpenChange = vi.fn()
    render(<Fruit onOpenChange={onOpenChange} />)
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('list')).toHaveFocus())

    await userEvent.keyboard(TAB)
    await sleep()

    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
    expect(focused()).toBe('after')
    expect(reasons(onOpenChange).at(-1)).toEqual([false, 'focus-out'])
  })

  it('Shift+Tab takes focus to the trigger, and leaves it open', async () => {
    const onOpenChange = vi.fn()
    render(<Fruit onOpenChange={onOpenChange} />)
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('list')).toHaveFocus())
    // Until the open settles, the List takes focus back
    await sleep(400)

    await userEvent.keyboard(SHIFT_TAB)
    await sleep()

    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(focused()).toBe('trigger')
    expect(reasons(onOpenChange)).toEqual([[true, 'trigger-press']])
  })
})

describe('Tab out of a Combobox, from its input', () => {
  for (const [key, to] of [
    // No focus guards around its popup (UI-791): on to the next tabbable.
    // On Base UI's popover, focus was lost to the body
    [TAB, 'after'],
    [SHIFT_TAB, 'before'],
  ] as const) {
    it(`${key === TAB ? 'Tab' : 'Shift+Tab'} closes it with focus-out, focus to ${to}`, async () => {
      const onOpenChange = vi.fn()
      render(
        <Page>
          <Combobox.Root onOpenChange={onOpenChange}>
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
        </Page>,
      )
      await userEvent.click(screen.getByTestId('input'))
      await userEvent.keyboard('a')
      await waitFor(() =>
        expect(screen.getByTestId('popup')).toBeInTheDocument(),
      )

      await userEvent.keyboard(key)
      await sleep()

      expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
      expect(focused()).toBe(to)
      expect(reasons(onOpenChange).at(-1)).toEqual([false, 'focus-out'])
    })
  }
})

describe('Tab in a modal CommandMenu (Base UI Dialog’s trap)', () => {
  function Menu() {
    const [open, setOpen] = React.useState(false)
    return (
      <Page>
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
              <button type="button" data-testid="last">
                Last
              </button>
            </CommandMenu.Popup>
          </CommandMenu.Portal>
        </CommandMenu.Root>
      </Page>
    )
  }

  it('Tab from the popup’s last tabbable wraps to its first; it stays open', async () => {
    render(<Menu />)
    await userEvent.click(screen.getByTestId('opener'))
    await waitFor(() => expect(screen.getByTestId('input')).toHaveFocus())

    screen.getByTestId('last').focus()
    await userEvent.keyboard(TAB)
    await sleep()

    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(focused()).toBe('input')
  })

  it('Shift+Tab from its input stays there (the menu’s own Tab handling)', async () => {
    render(<Menu />)
    await userEvent.click(screen.getByTestId('opener'))
    await waitFor(() => expect(screen.getByTestId('input')).toHaveFocus())

    await userEvent.keyboard(SHIFT_TAB)
    await sleep()

    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(focused()).toBe('input')
  })
})
