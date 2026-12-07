import { act, render, screen, waitFor } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { DropdownMenu } from '../../dropdown-menu/index.js'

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
