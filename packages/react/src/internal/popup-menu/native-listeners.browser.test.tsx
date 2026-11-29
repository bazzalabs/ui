import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { CommandMenu } from '../../command-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { SuggestionMenu } from '../../suggestion-menu/index.js'
import type { ItemDef } from './index.js'

// The engine's native listeners don't act on a part's event before the
// consumer's React handler for it ("Event handlers" in packages/react/AGENTS.md).
// A real browser, for the native dispatch order: document capture listeners,
// then React's, then document bubble listeners.

type Handler = (event: React.SyntheticEvent) => void
const skip: Handler = (event) =>
  (
    event as unknown as { preventBaseUIHandler: () => void }
  ).preventBaseUIHandler()

const isOpen = () => screen.queryByTestId('popup') !== null

function Menu({
  trigger = {},
  list = {},
  popup = {},
  children,
  ...props
}: DropdownMenu.Root.Props & {
  trigger?: Record<string, unknown>
  list?: Record<string, Handler>
  popup?: Record<string, Handler>
}) {
  return (
    <DropdownMenu.Root {...props}>
      <DropdownMenu.Trigger data-testid="trigger" {...trigger}>
        Open
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup" {...popup}>
            <DropdownMenu.Surface>
              <DropdownMenu.List data-testid="list" {...list}>
                {children ?? <DropdownMenu.Item>A</DropdownMenu.Item>}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function SelectMenu({
  trigger = {},
  onOpenChange,
}: {
  trigger?: Record<string, unknown>
  onOpenChange?: (open: boolean) => void
}) {
  return (
    <Select.Root onOpenChange={onOpenChange}>
      <Select.Trigger data-testid="trigger" {...trigger}>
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
  )
}

type OnOpenChange = (open: boolean) => void

describe.each([
  [
    'DropdownMenu.Trigger',
    (trigger: Record<string, unknown>, onOpenChange: OnOpenChange) => (
      <Menu trigger={trigger} onOpenChange={onOpenChange} />
    ),
  ],
  [
    'Select.Trigger',
    (trigger: Record<string, unknown>, onOpenChange: OnOpenChange) => (
      <SelectMenu trigger={trigger} onOpenChange={onOpenChange} />
    ),
  ],
] as const)('%s: a press that closes its open menu', (_, renderMenu) => {
  const onOpenChange = vi.fn()
  /** The open changes so far: `true` opened, `false` closed. */
  const changes = () => onOpenChange.mock.calls.map(([open]) => open)

  async function openThenPress(trigger: Record<string, unknown>) {
    onOpenChange.mockClear()
    render(renderMenu(trigger, onOpenChange))
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(isOpen()).toBe(true))
    await userEvent.click(screen.getByTestId('trigger'))
    // Past the click and a close animation's frame
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
  }

  it('runs after the consumer’s pointerdown handler', async () => {
    const atPointerDown: boolean[][] = []
    await openThenPress({ onPointerDown: () => atPointerDown.push(changes()) })
    // The opening press, then the closing one: not closed yet as it ran
    expect(atPointerDown).toEqual([[], [true]])
    expect(changes()).toEqual([true, false])
    expect(isOpen()).toBe(false)
  })

  it('lets the consumer’s onClick see the click it fires, and the menu stays closed', async () => {
    const onClick = vi.fn()
    await openThenPress({ onClick })
    expect(onClick).toHaveBeenCalledTimes(2)
    expect(isOpen()).toBe(false)
  })

  /** Enter on the trigger: a click with no press before it. */
  async function opensFromKeyboard() {
    act(() => screen.getByTestId('trigger').focus())
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(isOpen()).toBe(true))
  }

  it('stays closed when the consumer’s onClick skips Base UI’s handling too, and the next click opens it', async () => {
    let presses = 0
    await openThenPress({
      onClick: (event) => {
        presses++
        if (presses === 2) skip(event)
      },
    })
    expect(isOpen()).toBe(false)
    await opensFromKeyboard()
  })

  it('stays closed when its `render` element’s onClick skips its handling, and the next click opens it', async () => {
    let presses = 0
    const Button = (props: React.ComponentProps<'button'>) => (
      <button type="button" {...props} />
    )
    await openThenPress({
      render: (
        <Button
          onClick={(event) => {
            presses++
            if (presses === 2) skip(event)
          }}
        />
      ),
    })
    expect(isOpen()).toBe(false)
    await opensFromKeyboard()
  })

  it('is skipped by the consumer’s preventBaseUIHandler(): the click closes it instead', async () => {
    const atClick: boolean[][] = []
    let presses = 0
    await openThenPress({
      onPointerDown: (event) => {
        presses++
        if (presses === 2) skip(event)
      },
      onClick: () => atClick.push(changes()),
    })
    // Not closed yet at the second click: no pointerdown close, so Base UI's
    // toggle closes it
    expect(atClick).toEqual([[], [true]])
    expect(changes()).toEqual([true, false])
    expect(isOpen()).toBe(false)
  })

  it('lets a click open it after a closing press that fired none, when the consumer skips the next press', async () => {
    let skipping = false
    render(
      renderMenu(
        {
          onPointerDown: (event: React.SyntheticEvent) =>
            skipping && skip(event),
        },
        onOpenChange,
      ),
    )
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(isOpen()).toBe(true))
    // A press that closes it, released away from the trigger: no click
    act(() => {
      fireEvent.pointerDown(screen.getByTestId('trigger'), {
        pointerType: 'mouse',
        button: 0,
      })
    })
    await waitFor(() => expect(isOpen()).toBe(false))
    skipping = true
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(isOpen()).toBe(true))
  })

  /** Opens the menu, then closes it with a press that fires no click. */
  async function openThenPressWithoutClick(
    trigger: Record<string, unknown>,
    button: number,
  ) {
    onOpenChange.mockClear()
    render(renderMenu(trigger, onOpenChange))
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(isOpen()).toBe(true))
    act(() => {
      fireEvent.pointerDown(screen.getByTestId('trigger'), {
        pointerType: 'mouse',
        button,
      })
    })
    await waitFor(() => expect(isOpen()).toBe(false))
  }

  it.each([
    ['a press released off the trigger', 0],
    ['a right-click', 2],
  ])('opens from the keyboard after %s closed it', async (_, button) => {
    await openThenPressWithoutClick({}, button)
    await opensFromKeyboard()
  })

  it('opens on a click after a closing press, when its `render` element’s onPointerDown skips its handling', async () => {
    let skipping = false
    const Button = (props: React.ComponentProps<'button'>) => (
      <button type="button" {...props} />
    )
    await openThenPressWithoutClick(
      {
        render: (
          <Button
            onPointerDown={(event) => {
              if (skipping) skip(event)
            }}
          />
        ),
      },
      0,
    )
    skipping = true
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(isOpen()).toBe(true))
  })
})

/** Three checkbox rows in a menu that's open and focused. */
async function openCheckboxMenu(
  props: Omit<React.ComponentProps<typeof Menu>, 'children'> = {},
  onCheckedChange = vi.fn(),
) {
  render(
    <Menu {...props}>
      {(['a', 'b', 'c'] as const).map((name) => (
        <DropdownMenu.CheckboxItem
          key={name}
          data-testid={`cb-${name}`}
          onCheckedChange={onCheckedChange}
        >
          {name}
        </DropdownMenu.CheckboxItem>
      ))}
    </Menu>,
  )
  await userEvent.click(screen.getByTestId('trigger'))
  await waitFor(() => expect(screen.getByTestId('list')).toHaveFocus())
  return onCheckedChange
}

const pending = () =>
  ['a', 'b', 'c'].filter((name) =>
    screen.getByTestId(`cb-${name}`).hasAttribute('data-pending'),
  )

describe('Escape during a keyboard span', () => {
  async function span(props: Parameters<typeof openCheckboxMenu>[0]) {
    const onCheckedChange = await openCheckboxMenu(props)
    await userEvent.keyboard('{Shift>}{ArrowDown}')
    expect(pending().length).toBeGreaterThan(0)
    return onCheckedChange
  }

  it('reaches the consumer’s onKeyDown first, then cancels the span and keeps the menu open', async () => {
    const seen: string[][] = []
    const onCheckedChange = await span({
      list: {
        onKeyDown: (event) => {
          if ((event as React.KeyboardEvent).key === 'Escape')
            seen.push(pending())
        },
      },
    })
    await userEvent.keyboard('{Escape}{/Shift}')
    // The span was still pending as the consumer's handler ran
    expect(seen).toHaveLength(1)
    expect(seen[0]?.length).toBeGreaterThan(0)
    expect(pending()).toEqual([])
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(isOpen()).toBe(true)
  })

  /** A span in a menu whose focus zone sits outside its List. */
  async function spanThenZone(
    onZoneKeyDown: Handler,
    popup: Record<string, Handler> = {},
  ) {
    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup" {...popup}>
              <DropdownMenu.Surface>
                <DropdownMenu.Header>
                  <DropdownMenu.FocusZone>
                    <button
                      type="button"
                      data-testid="zone-btn"
                      onKeyDown={onZoneKeyDown}
                    >
                      Z
                    </button>
                  </DropdownMenu.FocusZone>
                </DropdownMenu.Header>
                <DropdownMenu.List data-testid="list">
                  {(['a', 'b', 'c'] as const).map((name) => (
                    <DropdownMenu.CheckboxItem
                      key={name}
                      data-testid={`cb-${name}`}
                    >
                      {name}
                    </DropdownMenu.CheckboxItem>
                  ))}
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await userEvent.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('list')).toHaveFocus())
    await userEvent.keyboard('{Shift>}{ArrowDown}')
    expect(pending().length).toBeGreaterThan(0)
    act(() => screen.getByTestId('zone-btn').focus())
    await userEvent.keyboard('{Escape}{/Shift}')
  }

  it('reaches the consumer’s onKeyDown from a focus zone first, then cancels the span', async () => {
    const seen: string[][] = []
    await spanThenZone((event) => {
      if ((event as React.KeyboardEvent).key === 'Escape') seen.push(pending())
    })
    expect(seen).toHaveLength(1)
    expect(seen[0]?.length).toBeGreaterThan(0)
    expect(pending()).toEqual([])
    expect(isOpen()).toBe(true)
  })

  it('cancels the span whatever the popup’s consumer handler does', async () => {
    await spanThenZone(() => {}, { onKeyDown: skip })
    expect(pending()).toEqual([])
    expect(isOpen()).toBe(true)
  })
})

describe('Escape during a drag press', () => {
  async function drag(props: Parameters<typeof openCheckboxMenu>[0]) {
    const onCheckedChange = await openCheckboxMenu({
      dragSelection: 'keep',
      ...props,
    })
    const rect = (name: string) =>
      screen.getByTestId(`cb-${name}`).getBoundingClientRect()
    const a = rect('a')
    const c = rect('c')
    fireEvent.pointerDown(screen.getByTestId('cb-a'), {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      clientX: a.left + 4,
      clientY: a.top + a.height / 2,
    })
    fireEvent.pointerMove(document, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: c.left + 4,
      clientY: c.top + c.height / 2,
    })
    await waitFor(() => expect(pending().length).toBeGreaterThan(1))
    return { onCheckedChange, a }
  }

  it('reaches the consumer’s onKeyDown first, then cancels the drag and keeps the menu open', async () => {
    const seen: string[][] = []
    const { onCheckedChange, a } = await drag({
      list: {
        onKeyDown: (event) => {
          if ((event as React.KeyboardEvent).key === 'Escape')
            seen.push(pending())
        },
      },
    })
    act(() => {
      fireEvent.keyDown(screen.getByTestId('list'), { key: 'Escape' })
    })
    expect(seen).toHaveLength(1)
    expect(seen[0]?.length).toBeGreaterThan(1)
    expect(pending()).toEqual([])
    fireEvent.pointerUp(document, {
      pointerId: 1,
      pointerType: 'mouse',
      clientY: a.top + a.height / 2,
    })
    expect(onCheckedChange).not.toHaveBeenCalled()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(isOpen()).toBe(true)
  })

  it('cancels the drag whatever the popup’s consumer handler does', async () => {
    await drag({ popup: { onKeyDown: skip } })
    act(() => {
      fireEvent.keyDown(screen.getByTestId('list'), { key: 'Escape' })
    })
    expect(pending()).toEqual([])
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(isOpen()).toBe(true)
  })
})

describe('a press inside a SuggestionMenu popup', () => {
  async function openSuggestions(popup: Record<string, Handler> = {}) {
    const menu = SuggestionMenu.createHandle()
    const seen: boolean[] = []
    const item = (value: string): ItemDef => ({
      kind: 'item',
      value,
      render: ({ props }) => (
        <SuggestionMenu.Item
          {...props}
          data-testid={value}
          onMouseDown={(event) => seen.push(event.defaultPrevented)}
        >
          {value}
        </SuggestionMenu.Item>
      ),
    })
    function Rows() {
      const { nodes, renderNode } = SuggestionMenu.useDataList()
      return <>{nodes.map(renderNode)}</>
    }
    render(
      <>
        <textarea
          data-testid="host"
          ref={(element) => {
            if (element) menu.attach(element)
          }}
        />
        <SuggestionMenu.Root handle={menu}>
          <SuggestionMenu.Portal>
            <SuggestionMenu.Positioner>
              <SuggestionMenu.Popup data-testid="popup" {...popup}>
                <SuggestionMenu.Surface content={[item('Alice'), item('Bob')]}>
                  <SuggestionMenu.List>
                    <Rows />
                  </SuggestionMenu.List>
                </SuggestionMenu.Surface>
              </SuggestionMenu.Popup>
            </SuggestionMenu.Positioner>
          </SuggestionMenu.Portal>
        </SuggestionMenu.Root>
      </>,
    )
    act(() => menu.update({ query: '' }))
    const row = await screen.findByTestId('Bob')
    const press = () => {
      const event = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        composed: true,
      })
      row.dispatchEvent(event)
      return event.defaultPrevented
    }
    return { seen, press, row }
  }

  it('keeps focus in the host through a real press on a row', async () => {
    const { row } = await openSuggestions()
    const host = screen.getByTestId('host')
    act(() => host.focus())
    await userEvent.click(row)
    expect(host).toHaveFocus()
  })

  it('reaches the consumer’s onMouseDown before it keeps focus in the host', async () => {
    const { seen, press } = await openSuggestions()
    expect(press()).toBe(true)
    expect(seen).toEqual([false])
  })

  it('lets the press take focus when the popup’s consumer skips keeping it', async () => {
    const { press } = await openSuggestions({ onMouseDown: skip })
    expect(press()).toBe(false)
  })
})

/** Checkbox rows `<prefix>-a` … `<prefix>-c`. */
function Rows({
  prefix,
  onCheckedChange,
}: {
  prefix: string
  onCheckedChange?: (checked: boolean) => void
}) {
  return (
    <>
      {(['a', 'b', 'c'] as const).map((name) => (
        <DropdownMenu.CheckboxItem
          key={name}
          data-testid={`${prefix}-${name}`}
          onCheckedChange={onCheckedChange}
        >
          {name}
        </DropdownMenu.CheckboxItem>
      ))}
    </>
  )
}
const pendingIn = (prefix: string) =>
  ['a', 'b', 'c'].filter((name) =>
    screen.getByTestId(`${prefix}-${name}`).hasAttribute('data-pending'),
  )

/** A mouse drag from `<prefix>-a` to `<prefix>-c`, left pressed. */
async function dragAcross(prefix: string) {
  const rect = (name: string) =>
    screen.getByTestId(`${prefix}-${name}`).getBoundingClientRect()
  const a = rect('a')
  const c = rect('c')
  fireEvent.pointerDown(screen.getByTestId(`${prefix}-a`), {
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: a.left + 4,
    clientY: a.top + a.height / 2,
  })
  fireEvent.pointerMove(document, {
    pointerId: 1,
    pointerType: 'mouse',
    clientX: c.left + 4,
    clientY: c.top + c.height / 2,
  })
  await waitFor(() => expect(pendingIn(prefix).length).toBeGreaterThan(1))
  return () =>
    fireEvent.pointerUp(document, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: c.left + 4,
      clientY: c.top + c.height / 2,
    })
}

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })

describe('Escape during a gesture, where the menu handles Escape itself', () => {
  function NestedMenu({
    onCheckedChange,
    subRows = true,
    subOpen = true,
  }: {
    onCheckedChange?: (checked: boolean) => void
    subRows?: boolean
    subOpen?: boolean
  }) {
    return (
      <DropdownMenu.Root defaultOpen dragSelection="keep">
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List data-testid="list">
                  <Rows prefix="root" onCheckedChange={onCheckedChange} />
                  <DropdownMenu.Submenu defaultOpen={subOpen}>
                    <DropdownMenu.SubmenuTrigger>
                      More
                    </DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Positioner>
                        <DropdownMenu.Popup data-testid="sub-popup">
                          <DropdownMenu.Surface>
                            <DropdownMenu.List data-testid="sub-list">
                              {subRows ? (
                                <Rows
                                  prefix="sub"
                                  onCheckedChange={onCheckedChange}
                                />
                              ) : (
                                <DropdownMenu.Item>Sub</DropdownMenu.Item>
                              )}
                            </DropdownMenu.List>
                          </DropdownMenu.Surface>
                        </DropdownMenu.Popup>
                      </DropdownMenu.Positioner>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Submenu>
                  <DropdownMenu.SubpageTrigger
                    targetPageId="page"
                    data-testid="page-trigger"
                  >
                    Page
                  </DropdownMenu.SubpageTrigger>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              <DropdownMenu.Subpage pageId="page">
                <DropdownMenu.Surface>
                  <DropdownMenu.List data-testid="page-list">
                    <Rows prefix="page" onCheckedChange={onCheckedChange} />
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Subpage>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  it('a drag in a submenu: cancels it, and leaves the submenu and the menu open', async () => {
    const onCheckedChange = vi.fn()
    render(<NestedMenu onCheckedChange={onCheckedChange} />)
    await screen.findByTestId('sub-list')
    await settle()
    // The submenu has focus, as when it's opened from the keyboard
    act(() => screen.getByTestId('sub-list').focus())
    const release = await dragAcross('sub')
    act(() => {
      fireEvent.keyDown(screen.getByTestId('sub-list'), { key: 'Escape' })
    })
    expect(pendingIn('sub')).toEqual([])
    release()
    await settle()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(screen.queryByTestId('sub-popup')).not.toBeNull()
    expect(isOpen()).toBe(true)
  })

  it('a drag in a subpage: cancels it, and stays on the page', async () => {
    const onCheckedChange = vi.fn()
    render(<NestedMenu onCheckedChange={onCheckedChange} subRows={false} />)
    await screen.findByTestId('page-trigger')
    fireEvent.click(screen.getByTestId('page-trigger'))
    await screen.findByTestId('page-list')
    await settle()
    const release = await dragAcross('page')
    act(() => {
      fireEvent.keyDown(screen.getByTestId('page-list'), { key: 'Escape' })
    })
    expect(pendingIn('page')).toEqual([])
    release()
    await settle()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(screen.queryByTestId('page-list')).not.toBeNull()
    expect(isOpen()).toBe(true)
  })

  it('a keyboard span with focus in a submenu’s List: cancels it, and leaves the submenu open', async () => {
    const onCheckedChange = vi.fn()
    render(
      <NestedMenu
        onCheckedChange={onCheckedChange}
        subRows={false}
        subOpen={false}
      />,
    )
    await screen.findByTestId('list')
    await settle()
    act(() => screen.getByTestId('list').focus())
    // The span runs onto the submenu's trigger, which opens its submenu and
    // moves focus into it, the span still active in the root's List
    await userEvent.keyboard(
      '{Shift>}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}',
    )
    await waitFor(() => expect(screen.getByTestId('sub-list')).toHaveFocus())
    expect(pendingIn('root').length).toBeGreaterThan(0)
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(pendingIn('root')).toEqual([])
    expect(screen.queryByTestId('sub-popup')).not.toBeNull()
    await userEvent.keyboard('{/Shift}')
    expect(onCheckedChange).not.toHaveBeenCalled()
  })
})

describe('Escape during a gesture that a consumer’s handler stops on the way', () => {
  function ZoneMenu({
    onCheckedChange,
  }: {
    onCheckedChange?: (checked: boolean) => void
  }) {
    return (
      <DropdownMenu.Root defaultOpen dragSelection="keep">
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.Header>
                  <DropdownMenu.FocusZone>
                    <button
                      type="button"
                      data-testid="zone-btn"
                      onKeyDown={(event) => event.stopPropagation()}
                    >
                      Z
                    </button>
                  </DropdownMenu.FocusZone>
                </DropdownMenu.Header>
                <DropdownMenu.List data-testid="list">
                  <Rows prefix="root" onCheckedChange={onCheckedChange} />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  it('still cancels a drag, which commits nothing on release', async () => {
    const onCheckedChange = vi.fn()
    render(<ZoneMenu onCheckedChange={onCheckedChange} />)
    await screen.findByTestId('list')
    await settle()
    const release = await dragAcross('root')
    act(() => screen.getByTestId('zone-btn').focus())
    act(() => {
      fireEvent.keyDown(screen.getByTestId('zone-btn'), { key: 'Escape' })
    })
    await settle()
    expect(pendingIn('root')).toEqual([])
    release()
    await settle()
    expect(onCheckedChange).not.toHaveBeenCalled()
  })

  it('still cancels a keyboard span, which commits nothing on Shift’s release', async () => {
    const onCheckedChange = vi.fn()
    render(<ZoneMenu onCheckedChange={onCheckedChange} />)
    await screen.findByTestId('list')
    await settle()
    act(() => screen.getByTestId('list').focus())
    await userEvent.keyboard('{Shift>}{ArrowDown}')
    expect(pendingIn('root').length).toBeGreaterThan(0)
    act(() => screen.getByTestId('zone-btn').focus())
    await userEvent.keyboard('{Escape}')
    await settle()
    await userEvent.keyboard('{/Shift}')
    expect(pendingIn('root')).toEqual([])
    expect(onCheckedChange).not.toHaveBeenCalled()
  })
})

describe('a release in the same task as an Escape a consumer’s handler stopped', () => {
  function StoppingMenu({
    onCheckedChange,
  }: {
    onCheckedChange: (checked: boolean) => void
  }) {
    return (
      <DropdownMenu.Root defaultOpen dragSelection="keep">
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.Header>
                  <DropdownMenu.FocusZone>
                    <button
                      type="button"
                      data-testid="zone-btn"
                      onKeyDown={(event) => event.stopPropagation()}
                    >
                      Z
                    </button>
                  </DropdownMenu.FocusZone>
                </DropdownMenu.Header>
                <DropdownMenu.List data-testid="list">
                  <Rows prefix="root" onCheckedChange={onCheckedChange} />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  it('commits nothing for a drag released at once', async () => {
    const onCheckedChange = vi.fn()
    render(<StoppingMenu onCheckedChange={onCheckedChange} />)
    await screen.findByTestId('list')
    await settle()
    const release = await dragAcross('root')
    act(() => {
      fireEvent.keyDown(screen.getByTestId('zone-btn'), { key: 'Escape' })
      release()
    })
    await settle()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(pendingIn('root')).toEqual([])
  })

  it('commits nothing for a keyboard span whose Shift is released at once', async () => {
    const onCheckedChange = vi.fn()
    render(<StoppingMenu onCheckedChange={onCheckedChange} />)
    await screen.findByTestId('list')
    await settle()
    act(() => screen.getByTestId('list').focus())
    await userEvent.keyboard('{Shift>}{ArrowDown}')
    expect(pendingIn('root').length).toBeGreaterThan(0)
    act(() => {
      fireEvent.keyDown(screen.getByTestId('zone-btn'), { key: 'Escape' })
      fireEvent.keyUp(document, { key: 'Shift' })
    })
    await settle()
    await userEvent.keyboard('{/Shift}')
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(pendingIn('root')).toEqual([])
  })
})

describe('CommandMenu.Popup: Escape during a drag from outside its List', () => {
  it('reaches the consumer’s onKeyDown first, then cancels the drag, and the dialog stays open', async () => {
    const onCheckedChange = vi.fn()
    const seen: string[][] = []
    render(
      <CommandMenu.Root defaultOpen dragSelection="keep">
        <CommandMenu.Portal>
          <CommandMenu.Popup data-testid="popup">
            <button
              type="button"
              data-testid="outside-list"
              onKeyDown={(event) => {
                if (event.key === 'Escape') seen.push(pendingIn('cmd'))
              }}
            >
              Outside the list
            </button>
            <CommandMenu.Surface>
              <CommandMenu.Input />
              <CommandMenu.List>
                {(['a', 'b', 'c'] as const).map((name) => (
                  <CommandMenu.CheckboxItem
                    key={name}
                    value={name}
                    data-testid={`cmd-${name}`}
                    onCheckedChange={onCheckedChange}
                  >
                    {name}
                  </CommandMenu.CheckboxItem>
                ))}
              </CommandMenu.List>
            </CommandMenu.Surface>
          </CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>,
    )
    await screen.findByTestId('cmd-c')
    await settle()
    const release = await dragAcross('cmd')
    act(() => screen.getByTestId('outside-list').focus())
    act(() => {
      fireEvent.keyDown(screen.getByTestId('outside-list'), { key: 'Escape' })
    })
    expect(seen).toHaveLength(1)
    expect(seen[0]?.length).toBeGreaterThan(1)
    expect(pendingIn('cmd')).toEqual([])
    release()
    await settle()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(isOpen()).toBe(true)
  })
})
