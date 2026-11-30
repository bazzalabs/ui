import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { Combobox } from '../../combobox/index.js'
import { CommandMenu } from '../../command-menu/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { SuggestionMenu } from '../../suggestion-menu/index.js'
import { markedElements } from './layer/test-helpers.js'

// What carries Base UI's `data-base-ui-inert` marker while today's members
// are open (Base UI's focus manager marks outside the popup), pinned before
// they move onto the layer stack's marks (UI-699, UI-700). `page` is the
// element holding the test's page, `backdrop` and `guard` the popup's own,
// in its portal.

const sleep = (ms = 250) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

function Page(props: { children: React.ReactNode }) {
  return (
    <div data-testid="app">
      <button type="button">before</button>
      {props.children}
      <div>after</div>
    </div>
  )
}

function Dropdown(props: {
  modal?: boolean | 'trap-focus'
  hover?: boolean
  children?: React.ReactNode
}) {
  return (
    <DropdownMenu.Root modal={props.modal}>
      <DropdownMenu.Trigger
        data-testid="trigger"
        openOnHover={props.hover}
        delay={0}
      >
        Open
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner data-testid="positioner">
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                {props.children}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

async function click() {
  await userEvent.click(screen.getByTestId('trigger'))
  await sleep()
}

describe('DropdownMenu: the marker', () => {
  for (const [name, modal, expected] of [
    [
      'modal by default: the page and the backdrop',
      undefined,
      ['backdrop', 'page'],
    ],
    ['modal={false}: the page', false, ['page']],
    ["modal='trap-focus': the page", 'trap-focus', ['page']],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
          <Dropdown modal={modal} />
        </Page>,
      )
      await click()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(markedElements()).toEqual(expected)
    })
  }

  it('none on a hover’s open', async () => {
    render(
      <Page>
        <Dropdown hover />
      </Page>,
    )
    await userEvent.hover(screen.getByTestId('trigger'))
    await sleep(400)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(markedElements()).toEqual([])
  })

  it('with a submenu open, its positioner too (the submenu marks it), and none once closed', async () => {
    render(
      <Page>
        <Dropdown>
          <DropdownMenu.Submenu>
            <DropdownMenu.SubmenuTrigger data-testid="submenu-trigger">
              More
            </DropdownMenu.SubmenuTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup data-testid="submenu">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item value="b">B</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Submenu>
        </Dropdown>
      </Page>,
    )
    await click()
    await userEvent.hover(screen.getByTestId('submenu-trigger'))
    await sleep(500)
    expect(screen.getByTestId('submenu')).toBeInTheDocument()
    expect(markedElements()).toEqual(['backdrop', 'page', 'positioner'])

    await userEvent.keyboard('{Escape}')
    await sleep()
    expect(screen.queryByTestId('submenu')).not.toBeInTheDocument()
    expect(markedElements()).toEqual(['backdrop', 'page'])

    await userEvent.keyboard('{Escape}')
    await sleep()
    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
    expect(markedElements()).toEqual([])
  })

  // The known edge on `MarkCounts` (`mark-outside.ts`) since UI-785: a
  // Base UI popover's marks are counted apart from our layer's, so it marks
  // our portal's container (`div`) where it marked Base UI's positioner
  it('with a Base UI Popover opened from its popup, its portal’s container', async () => {
    render(
      <Page>
        <Dropdown modal={false}>
          <Popover.Root>
            <Popover.Trigger data-testid="popover-trigger">
              Popover
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="popover">popover</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </Dropdown>
      </Page>,
    )
    await click()
    screen.getByTestId('popover-trigger').click()
    await sleep()
    expect(screen.getByTestId('popover')).toBeInTheDocument()
    expect(screen.getByTestId('popup')).toBeInTheDocument()

    expect(markedElements()).toEqual(['div', 'page'])
  })
})

describe('Select, Combobox, ContextMenu: the marker', () => {
  it('Select, modal by default: the page and the backdrop', async () => {
    render(
      <Page>
        <Select.Root>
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
      </Page>,
    )
    await click()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(markedElements()).toEqual(['backdrop', 'page'])
  })

  for (const [name, modal, expected] of [
    ['Combobox, not modal by default: the page', undefined, ['page']],
    ['Combobox, modal: the page and the backdrop', true, ['backdrop', 'page']],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
          <Combobox.Root modal={modal}>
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
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(markedElements()).toEqual(expected)
    })
  }

  for (const [name, modal, expected] of [
    [
      'ContextMenu, modal by default: the page and the backdrop',
      undefined,
      ['backdrop', 'page'],
    ],
    ['ContextMenu, modal={false}: the page', false, ['page']],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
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
        </Page>,
      )
      await userEvent.click(screen.getByTestId('trigger'), { button: 'right' })
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(markedElements()).toEqual(expected)
    })
  }
})

describe('CommandMenu and SuggestionMenu: the marker', () => {
  for (const [name, modal, expected] of [
    [
      'CommandMenu, modal by default: the page, the backdrop, its guards',
      undefined,
      ['backdrop', 'guard', 'guard', 'page'],
    ],
    [
      'CommandMenu, modal={false}: the page, its guards',
      false,
      ['guard', 'guard', 'page'],
    ],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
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
        </Page>,
      )
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(markedElements()).toEqual(expected)
    })
  }

  it('SuggestionMenu, opened by its handle: the page', async () => {
    const menu = SuggestionMenu.createHandle()
    render(
      <Page>
        <input aria-label="host" data-testid="host" />
        <SuggestionMenu.Root handle={menu}>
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
    screen.getByTestId('host').focus()
    act(() =>
      menu.update({ query: '', anchor: () => new DOMRect(10, 20, 0, 16) }),
    )
    await sleep()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(markedElements()).toEqual(['page'])
  })
})
