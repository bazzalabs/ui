import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { describe, expect, it, vi } from 'vitest'
import { CommandMenu, useDataList } from '../../command-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { useMenuTree } from './contexts/menu-tree-context.js'
import { usePopupSurfaceId } from './contexts/popup-surface-id-context.js'
import { useMaybeSubpageStack } from './contexts/subpage-stack-context.js'
import { useMaybeMenuSurfaceTier } from './contexts/surface-tier-context.js'
import { DataPopupContext } from './data-first/context.js'
import type { MenuTreeStore } from './store/MenuTreeStore.js'

/**
 * Every popup part does the same as its level's popup, whatever its Base UI
 * part: `PopupMenu.Popup` over a popover's, `CommandMenu.Popup` over a
 * dialog's. Each provides its surface id, its subpages and its data-first
 * data, renders its subpages, marks itself navigating, and gives a
 * `className` or `render` function its subpage state.
 */

interface Seen {
  surfaceId: string | null
  tierId: string | undefined
  stack: boolean
  dataPopup: boolean
}
let seen: Seen | null = null
function Probe() {
  seen = {
    surfaceId: usePopupSurfaceId(),
    tierId: useMaybeMenuSurfaceTier()?.surfaceId,
    stack: useMaybeSubpageStack() !== null,
    dataPopup: React.useContext(DataPopupContext) !== null,
  }
  return null
}

interface PopupState {
  hasOpenSubpage: boolean
  subpageId: string | null
}

interface ShellProps {
  children: React.ReactNode
  popupProps: {
    className?: (state: PopupState) => string
    render?: (
      props: React.HTMLAttributes<HTMLElement>,
      state: PopupState,
    ) => React.ReactElement
  }
}

function Pages({ Parts }: { Parts: typeof DropdownMenu | typeof CommandMenu }) {
  return (
    <>
      <Probe />
      <Parts.Surface>
        <Parts.List>
          <Parts.SubpageTrigger targetPageId="page">Go</Parts.SubpageTrigger>
        </Parts.List>
      </Parts.Surface>
      <Parts.Subpage pageId="page">
        <Parts.Surface>
          <Parts.List>
            <Parts.Item>On the page</Parts.Item>
          </Parts.List>
        </Parts.Surface>
      </Parts.Subpage>
    </>
  )
}

const POPUPS = [
  {
    name: 'PopupMenu.Popup (popover)',
    Parts: DropdownMenu,
    Shell: ({ children, popupProps }: ShellProps) => (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup" {...popupProps}>
              {children}
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    ),
  },
  {
    name: 'CommandMenu.Popup (dialog)',
    Parts: CommandMenu,
    Shell: ({ children, popupProps }: ShellProps) => (
      <CommandMenu.Root defaultOpen>
        <CommandMenu.Portal>
          <CommandMenu.Popup data-testid="popup" {...popupProps}>
            {children}
          </CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>
    ),
  },
] as const

describe('a popup part', () => {
  for (const { name, Parts, Shell } of POPUPS) {
    it(`${name}: provides its body, navigates its subpages and gives its state`, async () => {
      const states: PopupState[] = []
      const className = (state: PopupState) => {
        states.push({
          hasOpenSubpage: state.hasOpenSubpage,
          subpageId: state.subpageId,
        })
        return state.hasOpenSubpage ? 'paged' : 'root'
      }
      seen = null
      render(
        <Shell popupProps={{ className }}>
          <Pages Parts={Parts} />
        </Shell>,
      )
      const popup = await screen.findByTestId('popup')
      await act(async () => {})
      const current = seen as Seen | null
      expect(current?.surfaceId).toBe(current?.tierId)
      expect(current?.stack).toBe(true)
      expect(current?.dataPopup).toBe(true)
      expect(popup).toHaveClass('root')

      act(() => screen.getByText('Go').click())
      await screen.findByText('On the page')
      expect(popup).toHaveAttribute('data-navigating')
      expect(popup).toHaveClass('paged')
      expect(states.at(-1)).toEqual({ hasOpenSubpage: true, subpageId: 'page' })
    })

    it(`${name}: gives a render function its subpage state`, async () => {
      const states: PopupState[] = []
      const renderPopup = (
        props: React.HTMLAttributes<HTMLElement>,
        state: PopupState,
      ) => {
        states.push({
          hasOpenSubpage: state.hasOpenSubpage,
          subpageId: state.subpageId,
        })
        return (
          <div {...props} data-page={state.subpageId ?? 'root'}>
            {props.children}
          </div>
        )
      }
      render(
        <Shell popupProps={{ render: renderPopup }}>
          <Pages Parts={Parts} />
        </Shell>,
      )
      const popup = await screen.findByTestId('popup')
      expect(popup).toHaveAttribute('data-page', 'root')
      act(() => screen.getByText('Go').click())
      await screen.findByText('On the page')
      expect(popup).toHaveAttribute('data-page', 'page')
      expect(states.at(-1)).toEqual({ hasOpenSubpage: true, subpageId: 'page' })
    })
  }

  it('CommandMenu.Popup renders its data-first subpages', async () => {
    function Rows() {
      const { nodes, renderNode } = useDataList()
      return <>{nodes.map(renderNode)}</>
    }
    render(
      <CommandMenu.Root defaultOpen>
        <CommandMenu.Portal>
          <CommandMenu.Popup>
            <CommandMenu.Surface
              content={[
                {
                  kind: 'subpage',
                  id: 'page',
                  value: 'Page',
                  nodes: [],
                  renderTrigger: ({ props }) => (
                    <CommandMenu.SubpageTrigger {...props}>
                      Page
                    </CommandMenu.SubpageTrigger>
                  ),
                  renderContent: () => <span>Outlet content</span>,
                },
              ]}
            >
              <CommandMenu.List>
                <Rows />
              </CommandMenu.List>
            </CommandMenu.Surface>
          </CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>,
    )
    await screen.findByText('Outlet content')
  })
})

describe('CommandMenu.Popup, as its tree’s popup', () => {
  it('is one of its tree’s elements, and claims presses on what it portals out', async () => {
    let tree: MenuTreeStore | null = null
    function TreeProbe() {
      tree = useMenuTree()
      return null
    }
    const onOpenChange = vi.fn()
    render(
      <CommandMenu.Root defaultOpen onOpenChange={onOpenChange}>
        <CommandMenu.Portal>
          <CommandMenu.Popup data-testid="popup">
            <TreeProbe />
            <CommandMenu.Surface>
              <CommandMenu.List>
                <CommandMenu.Item>Apple</CommandMenu.Item>
              </CommandMenu.List>
            </CommandMenu.Surface>
            {ReactDOM.createPortal(
              <div data-testid="portaled">Portaled</div>,
              document.body,
            )}
          </CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>,
    )
    const popup = await screen.findByTestId('popup')
    const current = tree as MenuTreeStore | null
    expect(current?.elements.owns(popup)).toBe(true)

    fireEvent.pointerDown(screen.getByTestId('portaled'))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })
})
