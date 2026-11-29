import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CommandMenu } from '../../command-menu/index.js'
import { hiddenElements } from './layer/test-helpers.js'

// What carries `aria-hidden="true"` while today's CommandMenu is open (Base
// UI's dialog hides the page from assistive tech when it's modal), pinned
// before it moves onto the layer stack's `hideOutside` (UI-700). The page
// holds a button before the menu, a live region and an element after it;
// `guard` is a focus guard, hidden on its own.

const sleep = (ms = 250) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

describe('CommandMenu: aria-hidden outside it', () => {
  for (const [name, modal, expected] of [
    [
      'modal by default: the page’s elements (not its live region) and the backdrop, deep in the page',
      undefined,
      ['after', 'backdrop', 'before', 'guard', 'guard'],
    ],
    [
      'modal={false}: none but its guards (four: the portal’s too, as it isn’t modal)',
      false,
      ['guard', 'guard', 'guard', 'guard'],
    ],
  ] as const) {
    it(name, async () => {
      const view = render(
        <div data-testid="app">
          <button type="button" data-testid="before">
            before
          </button>
          <CommandMenu.Root defaultOpen modal={modal}>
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
          <div aria-live="polite" data-testid="live" />
          <div data-testid="after">after</div>
        </div>,
      )
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(hiddenElements()).toEqual(expected)

      view.unmount()
      expect(hiddenElements()).toEqual([])
    })
  }
})
