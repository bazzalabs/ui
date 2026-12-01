import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { CommandMenu } from '../../command-menu/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { SuggestionMenu } from '../../suggestion-menu/index.js'
import type { ItemDef } from './index.js'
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

// ContextMenu (UI-784): Base UI's popover hides nothing of the page, modal
// or not, only its four focus guards (the popup's and the portal's)
describe('ContextMenu: aria-hidden outside it', () => {
  for (const [name, modal] of [
    ['modal by default: none but its guards', undefined],
    ['modal={false}: none but its guards', false],
  ] as const) {
    it(name, async () => {
      const view = render(
        <div data-testid="app">
          <button type="button" data-testid="before">
            before
          </button>
          <ContextMenu.Root modal={modal}>
            <ContextMenu.Trigger
              data-testid="trigger"
              style={{ width: 200, height: 200 }}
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
          <div aria-live="polite" data-testid="live" />
          <div data-testid="after">after</div>
        </div>,
      )
      await userEvent.click(screen.getByTestId('trigger'), { button: 'right' })
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(hiddenElements()).toEqual(['guard', 'guard', 'guard', 'guard'])

      view.unmount()
      expect(hiddenElements()).toEqual([])
    })
  }
})

// DropdownMenu (UI-775, pinned before UI-785 moves it onto our own layer):
// Base UI's popover hides nothing of the page, modal or not, only its
// focus guards
describe('DropdownMenu: aria-hidden outside it', () => {
  for (const [name, modal] of [
    ['modal by default: none but its guards', undefined],
    ['modal={false}: none but its guards', false],
    ['modal="trap-focus": none but its guards', 'trap-focus'],
  ] as const) {
    it(name, async () => {
      const view = render(
        <div data-testid="app">
          <button type="button" data-testid="before">
            before
          </button>
          <DropdownMenu.Root modal={modal}>
            <DropdownMenu.Trigger data-testid="trigger">
              Open
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup data-testid="popup">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>A</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <div aria-live="polite" data-testid="live" />
          <div data-testid="after">after</div>
        </div>,
      )
      await userEvent.click(screen.getByTestId('trigger'))
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      // The popup's, the portal's and the trigger's
      expect(hiddenElements()).toEqual(Array(6).fill('guard'))
      view.unmount()
      expect(hiddenElements()).toEqual([])
    })
  }
})

// Select (UI-776, pinned before UI-787 moves it onto our own layer): Base
// UI's popover hides nothing of the page, modal or not, only its focus
// guards
describe('Select: aria-hidden outside it', () => {
  for (const [name, modal] of [
    ['modal by default: none but its guards', undefined],
    ['modal={false}: none but its guards', false],
    ['modal="trap-focus": none but its guards', 'trap-focus'],
  ] as const) {
    it(name, async () => {
      const view = render(
        <div data-testid="app">
          <button type="button" data-testid="before">
            before
          </button>
          <Select.Root modal={modal}>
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
          <div aria-live="polite" data-testid="live" />
          <div data-testid="after">after</div>
        </div>,
      )
      await userEvent.click(screen.getByTestId('trigger'))
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      // The popup's, the portal's and the trigger's
      expect(hiddenElements()).toEqual(Array(6).fill('guard'))
      view.unmount()
      expect(hiddenElements()).toEqual([])
    })
  }
})

// SuggestionMenu (UI-778, pinned before UI-795 moves it onto our own
// layer): never modal; Base UI's popover hides nothing of the page, only
// its focus guards, while its host keeps focus
describe('SuggestionMenu: aria-hidden outside it', () => {
  it('opened from its host: none but its guards', async () => {
    const menu = SuggestionMenu.createHandle<SuggestionMenu.TextTriggerMatch>()
    const person: ItemDef = {
      kind: 'item',
      value: 'Alice',
      render: ({ props }) => (
        <SuggestionMenu.Item {...props}>Alice</SuggestionMenu.Item>
      ),
    }
    function Rows() {
      const { nodes, renderNode } = SuggestionMenu.useDataList()
      return <>{nodes.map(renderNode)}</>
    }
    function Page() {
      const ref = SuggestionMenu.useTextTrigger(menu, {
        triggers: [{ char: '@' }],
      })
      return (
        <div data-testid="app">
          <button type="button" data-testid="before">
            before
          </button>
          <textarea data-testid="host" aria-label="Message" ref={ref} />
          <SuggestionMenu.Root handle={menu}>
            <SuggestionMenu.Portal>
              <SuggestionMenu.Positioner>
                <SuggestionMenu.Popup data-testid="popup">
                  <SuggestionMenu.Surface content={[person]}>
                    <SuggestionMenu.List>
                      <Rows />
                    </SuggestionMenu.List>
                  </SuggestionMenu.Surface>
                </SuggestionMenu.Popup>
              </SuggestionMenu.Positioner>
            </SuggestionMenu.Portal>
          </SuggestionMenu.Root>
          <div aria-live="polite" data-testid="live" />
          <div data-testid="after">after</div>
        </div>
      )
    }
    const view = render(<Page />)
    await userEvent.click(screen.getByTestId('host'))
    await userEvent.keyboard('@')
    await sleep()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    // The popup's and the portal's
    expect(hiddenElements()).toEqual(Array(4).fill('guard'))
    view.unmount()
    expect(hiddenElements()).toEqual([])
  })
})
