import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { act, render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { DropdownMenu } from '../../dropdown-menu/index.js'

// Today's dismissal behaviours the layer stack takes over (UI-699), pinned
// on a member before it switches: Base UI overlays alongside the menu, and
// focus moves no press or Tab made.

const sleep = (ms = 50) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

const reasons = (spy: ReturnType<typeof vi.fn>) =>
  spy.mock.calls.map(([open, details]) => [open, details.reason])

function Menu(
  props: DropdownMenu.Root.Props & {
    onSubmenuOpenChange?: DropdownMenu.Submenu.Props['onOpenChange']
    item?: React.ReactNode
    container?: Element | null
  },
) {
  const { onSubmenuOpenChange, item, container, ...root } = props
  return (
    <DropdownMenu.Root {...root}>
      <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal container={container}>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List data-testid="list">
                <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                <DropdownMenu.Submenu onOpenChange={onSubmenuOpenChange}>
                  <DropdownMenu.SubmenuTrigger value="more">
                    More
                  </DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Positioner>
                      <DropdownMenu.Popup data-testid="submenu-popup">
                        <DropdownMenu.Surface>
                          <DropdownMenu.List data-testid="submenu-list">
                            <DropdownMenu.Item value="b">B</DropdownMenu.Item>
                          </DropdownMenu.List>
                        </DropdownMenu.Surface>
                      </DropdownMenu.Popup>
                    </DropdownMenu.Positioner>
                  </DropdownMenu.Portal>
                </DropdownMenu.Submenu>
              </DropdownMenu.List>
              {item}
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

async function open() {
  await userEvent.click(screen.getByTestId('trigger'))
  await waitFor(() => expect(screen.getByTestId('list')).toHaveFocus())
}

async function openSubmenu() {
  await open()
  await userEvent.keyboard('{ArrowDown}')
  await userEvent.keyboard('{ArrowRight}')
  await waitFor(() => expect(screen.getByTestId('submenu-list')).toHaveFocus())
}

describe('Base UI overlays alongside a DropdownMenu', () => {
  it('Escape in a menu inside a Base UI Dialog closes only the menu', async () => {
    const onOpenChange = vi.fn()
    const onDialogChange = vi.fn()
    render(
      <Dialog.Root defaultOpen onOpenChange={onDialogChange}>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="dialog"
            style={{ position: 'fixed', top: 40, left: 40, zIndex: 1 }}
          >
            <Menu onOpenChange={onOpenChange} />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>,
    )
    await open()

    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument(),
    )
    await sleep()

    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'escape-key'],
    ])
    expect(onDialogChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('dialog')).toBeInTheDocument()
  })

  it('Escape in a menu portaled into the Base UI Dialog or Popover it’s in closes only the menu', async () => {
    function InDialog(props: {
      onOpenChange: DropdownMenu.Root.Props['onOpenChange']
      onOuterChange: () => void
    }) {
      const [portal, setPortal] = React.useState<HTMLDivElement | null>(null)
      return (
        <Dialog.Root defaultOpen onOpenChange={props.onOuterChange}>
          <Dialog.Portal ref={setPortal}>
            <Dialog.Popup
              data-testid="outer"
              style={{ position: 'fixed', top: 40, left: 40, zIndex: 1 }}
            >
              <Menu onOpenChange={props.onOpenChange} container={portal} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )
    }
    function InPopover(props: {
      onOpenChange: DropdownMenu.Root.Props['onOpenChange']
      onOuterChange: () => void
    }) {
      const [portal, setPortal] = React.useState<HTMLDivElement | null>(null)
      return (
        <Popover.Root defaultOpen onOpenChange={props.onOuterChange}>
          <Popover.Trigger>Outer</Popover.Trigger>
          <Popover.Portal ref={setPortal}>
            <Popover.Positioner>
              <Popover.Popup data-testid="outer">
                <Menu onOpenChange={props.onOpenChange} container={portal} />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )
    }
    for (const [name, Outer] of [
      ['dialog', InDialog],
      ['popover', InPopover],
    ] as const) {
      const onOpenChange = vi.fn()
      const onOuterChange = vi.fn()
      const { unmount } = render(
        <Outer onOpenChange={onOpenChange} onOuterChange={onOuterChange} />,
      )
      await sleep()
      await open()
      expect([
        name,
        screen
          .getByTestId('outer')
          .closest('[data-base-ui-portal]')
          ?.contains(screen.getByTestId('popup')),
      ]).toEqual([name, true])

      await userEvent.keyboard('{Escape}')
      await waitFor(() =>
        expect(screen.queryByTestId('popup')).not.toBeInTheDocument(),
      )
      await sleep()

      expect([name, reasons(onOpenChange)]).toEqual([
        name,
        [
          [true, 'trigger-press'],
          [false, 'escape-key'],
        ],
      ])
      expect([name, onOuterChange.mock.calls]).toEqual([name, []])
      expect(screen.getByTestId('outer')).toBeInTheDocument()
      await waitFor(() => expect(screen.getByTestId('trigger')).toHaveFocus())
      unmount()
    }
  })

  it('Escape in a Base UI Popover opened from a menu item closes only the popover', async () => {
    const onOpenChange = vi.fn()
    const onPopoverChange = vi.fn()
    render(
      <Menu
        modal={false}
        onOpenChange={onOpenChange}
        item={
          <Popover.Root onOpenChange={onPopoverChange}>
            <Popover.Trigger data-testid="popover-trigger">
              Details
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="popover">
                  <button type="button" data-testid="popover-button">
                    Inside
                  </button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        }
      />,
    )
    await open()
    await userEvent.click(screen.getByTestId('popover-trigger'))
    await waitFor(() =>
      expect(screen.getByTestId('popover')).toBeInTheDocument(),
    )
    screen.getByTestId('popover-button').focus()

    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByTestId('popover')).not.toBeInTheDocument(),
    )
    await sleep()

    expect(reasons(onPopoverChange).at(-1)).toEqual([false, 'escape-key'])
    expect(reasons(onOpenChange)).toEqual([[true, 'trigger-press']])
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })
})

describe('focus moving out of a non-modal DropdownMenu', () => {
  it('a script moving focus from the List leaves the menu open', async () => {
    const onOpenChange = vi.fn()
    render(
      <>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Menu modal={false} onOpenChange={onOpenChange} />
      </>,
    )
    await open()

    act(() => screen.getByTestId('outside').focus())
    await sleep()

    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(reasons(onOpenChange)).toEqual([[true, 'trigger-press']])
  })

  it('a script moving focus from a submenu’s List leaves both open', async () => {
    const onOpenChange = vi.fn()
    const onSubmenuOpenChange = vi.fn()
    render(
      <>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Menu
          modal={false}
          onOpenChange={onOpenChange}
          onSubmenuOpenChange={onSubmenuOpenChange}
        />
      </>,
    )
    await openSubmenu()

    act(() => screen.getByTestId('outside').focus())
    await sleep()

    expect(screen.getByTestId('submenu-popup')).toBeInTheDocument()
    expect(reasons(onSubmenuOpenChange)).toEqual([[true, 'list-navigation']])
    expect(reasons(onOpenChange)).toEqual([[true, 'trigger-press']])
  })

  it('Tab from the List closes the tree with focus-out', async () => {
    const onOpenChange = vi.fn()
    render(<Menu modal={false} onOpenChange={onOpenChange} />)
    await open()

    await userEvent.keyboard('{Tab}')
    await waitFor(() =>
      expect(screen.queryByTestId('popup')).not.toBeInTheDocument(),
    )

    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'focus-out'],
    ])
  })
})
