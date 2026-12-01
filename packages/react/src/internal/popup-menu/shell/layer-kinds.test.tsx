import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../../../context-menu/index.js'
import { PopupMenuPortal } from '../components/portal/portal.js'
import { PopupMenuProviders } from '../components/providers.js'
import { useMenuElement } from '../hooks/use-menu-element.js'
import {
  LAYER_ANCHORED,
  LAYER_COVERING_POPOVER,
  LAYER_HOVERLESS_POPOVER,
} from './layer-kinds.js'
import { LAYER_POPOVER } from './layer-kinds-hover.js'
import { MenuRootLayer, useMenuRoot } from './menu-root.js'
import { OverlayBackdrop } from './overlay-backdrop.js'
import { LAYER_DIALOG, OverlayDialogRoot } from './overlay-dialog.js'
import {
  OverlayHoverlessPopup,
  OverlayHoverlessTrigger,
} from './overlay-hoverless.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import {
  type AnyOverlayKind,
  NO_POPUP_LAYER_MESSAGE,
  type OverlayKind,
  OverlayKindContext,
  type OverlayTreeElements,
  useMaybeOverlayKind,
  useOverlayPart,
} from './overlay-shell.js'
import { OverlayTrigger } from './overlay-trigger.js'

// The overlay kinds' parts and submenus (UI-774): what the shared menu
// parts render for each, and the kind they read where they render.

describe('the overlay kinds', () => {
  it('render our parts, on our own layer', () => {
    // Only a popover whose trigger may open on hover (DropdownMenu's,
    // Select's) renders the parts with the hover open (UI-733)
    for (const [kind, Popup, Trigger] of [
      [LAYER_POPOVER, OverlayPopup, OverlayTrigger],
      [LAYER_HOVERLESS_POPOVER, OverlayHoverlessPopup, OverlayHoverlessTrigger],
      [LAYER_COVERING_POPOVER, OverlayHoverlessPopup, OverlayHoverlessTrigger],
      [LAYER_ANCHORED, OverlayHoverlessPopup, OverlayHoverlessTrigger],
    ] as const) {
      expect(kind.parts).toMatchObject({
        Portal: OverlayPortal,
        Positioner: OverlayPositioner,
        Popup,
        Backdrop: OverlayBackdrop,
        Arrow: OverlayArrow,
        Trigger,
      })
      expect(kind.ownLayer).toBe(true)
    }
    // A dialog's popup is the member's own (CommandMenu's, UI-801): it
    // lends the shared parts none
    expect(LAYER_DIALOG).toEqual({
      name: 'dialog',
      Root: OverlayDialogRoot,
      ownLayer: true,
    })
  })

  it('open their submenus as popovers on the same layer', () => {
    // `SubmenuRoot`'s rule; a dialog's member has no submenus
    const submenuOf = (kind: AnyOverlayKind) => kind.submenu ?? kind
    // A kind with none opens its submenus as itself
    expect(submenuOf(LAYER_DIALOG)).toBe(LAYER_DIALOG)
    expect(submenuOf(LAYER_POPOVER)).toBe(LAYER_POPOVER)
    expect(submenuOf(LAYER_HOVERLESS_POPOVER)).toBe(LAYER_HOVERLESS_POPOVER)
    // A submenu trigger never opens on hover of its own (its submenu's
    // controller opens it), so theirs are popovers without it
    expect(submenuOf(LAYER_COVERING_POPOVER)).toBe(LAYER_HOVERLESS_POPOVER)
    expect(submenuOf(LAYER_ANCHORED)).toBe(LAYER_HOVERLESS_POPOVER)
  })

  it('a submenu opens as its parent kind’s submenus do: a ContextMenu’s as LAYER_HOVERLESS_POPOVER', () => {
    const seen: unknown[] = []
    function Read() {
      seen.push(useMaybeOverlayKind())
      return null
    }
    render(
      <ContextMenu.Root defaultOpen>
        <Read />
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Surface>
                <ContextMenu.List>
                  <ContextMenu.Submenu>
                    <Read />
                  </ContextMenu.Submenu>
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>,
    )
    expect(seen.slice(0, 2)).toEqual([
      LAYER_COVERING_POPOVER,
      LAYER_HOVERLESS_POPOVER,
    ])
  })

  it('are read where a part renders: its shell’s; none under the published PopupMenuProviders (no popup layer) or elsewhere', () => {
    const seen: unknown[] = []
    function Read() {
      seen.push(useMaybeOverlayKind(), useOverlayPart('Portal'))
      return null
    }
    render(
      <OverlayKindContext.Provider value={LAYER_POPOVER}>
        <Read />
      </OverlayKindContext.Provider>,
    )
    function Root() {
      const root = useMenuRoot({ open: undefined })
      return (
        <PopupMenuProviders
          menuTreeResolver={root.menuTreeResolver}
          store={root.store}
          focusOwnerStore={root.focusOwnerStore}
          openChainStore={root.openChainStore}
          disabled={root.disabled}
          depth={0}
          closeAll={root.closeAll}
          registerSurface={root.registerSurface}
          virtualization={root.virtualization}
        >
          <Read />
        </PopupMenuProviders>
      )
    }
    expect(seen).toEqual([LAYER_POPOVER, OverlayPortal])
    // Under the published providers (a root of a consumer's own: UI-798
    // took Base UI's popover from it), or outside any, a shared part has no
    // menu root; in a dialog's (whose popup is the member's own), its root
    // has no such part
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Root />)).toThrow(NO_POPUP_LAYER_MESSAGE)
    expect(() => render(<Read />)).toThrow(NO_POPUP_LAYER_MESSAGE)
    expect(NO_POPUP_LAYER_MESSAGE).toMatch(
      /inside a menu's root \(`DropdownMenu.Root`.*`PopupMenuProviders` provides no popup layer/,
    )
    expect(() =>
      render(
        <OverlayKindContext.Provider value={LAYER_DIALOG}>
          <Read />
        </OverlayKindContext.Provider>,
      ),
    ).toThrow('Portal is not supported by this menu root')
    function ReadTrigger() {
      useOverlayPart('Trigger')
      return null
    }
    expect(() =>
      render(
        <OverlayKindContext.Provider value={LAYER_DIALOG}>
          <ReadTrigger />
        </OverlayKindContext.Provider>,
      ),
    ).toThrow('Trigger is not supported by this menu root')
    error.mockRestore()
  })

  it('a shared part renders its kind’s part', () => {
    // Ours, which needs our root
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      render(
        <OverlayKindContext.Provider value={LAYER_POPOVER}>
          <PopupMenuPortal />
        </OverlayKindContext.Provider>,
      ),
    ).toThrow(/overlay root/)
    error.mockRestore()
  })

  it('on our own layer, the root level’s layer gets the member’s outside press and the tree’s popups', () => {
    const seen: Record<string, unknown>[] = []
    const Capture = (props: Record<string, unknown>) => {
      seen.push(props)
      return <>{props.children as React.ReactNode}</>
    }
    const kinds: OverlayKind<Record<string, unknown>>[] = [
      { name: 'popover', Root: Capture },
      { name: 'popover', Root: Capture, ownLayer: true },
    ]
    // A trigger the tree registers (a context menu's)
    function Trigger() {
      return <div ref={useMenuElement('trigger')} data-testid="trigger" />
    }
    function Root(props: { kind: OverlayKind<Record<string, unknown>> }) {
      const root = useMenuRoot({
        open: undefined,
        closeOnOutsidePress: 'click',
      })
      return (
        <MenuRootLayer
          root={root}
          kind={props.kind}
          closeOnOutsidePress="click"
        >
          <Trigger />
        </MenuRootLayer>
      )
    }
    for (const kind of kinds) render(<Root kind={kind} />)
    const [baseUI, ours] = [seen[0], seen.at(-1)]
    expect(baseUI).not.toHaveProperty('closeOnOutsidePress')
    expect(baseUI).not.toHaveProperty('treeElements')
    expect(ours).toMatchObject({ closeOnOutsidePress: 'click' })
    // Its trigger is the tree's, not a popup: a press there is outside, as
    // Base UI's
    const tree = ours?.treeElements as OverlayTreeElements
    expect(tree.contains(screen.getAllByTestId('trigger')[1] as Node)).toBe(
      false,
    )
  })
})
