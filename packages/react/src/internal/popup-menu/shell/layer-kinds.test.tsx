import { Popover } from '@base-ui/react/popover'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../../../context-menu/index.js'
import { PopupMenuProviders } from '../components/popover-providers.js'
import { PopupMenuPortal } from '../components/portal/portal.js'
import { useMenuElement } from '../hooks/use-menu-element.js'
import { DIALOG } from './dialog.js'
import {
  LAYER_ANCHORED,
  LAYER_COVERING_POPOVER,
  LAYER_POPOVER,
} from './layer-kinds.js'
import { MenuRootLayer, useMenuRoot } from './menu-root.js'
import { OverlayBackdrop } from './overlay-backdrop.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import {
  ANCHORED,
  type AnyOverlayKind,
  LIST_POPOVER,
  type OverlayKind,
  OverlayKindContext,
  type OverlayTreeElements,
  POPOVER,
  useMaybeOverlayKind,
  useOverlayPart,
} from './overlay-shell.js'
import { OverlayTrigger } from './overlay-trigger.js'

// The overlay kinds' parts and submenus (UI-774): what the shared menu
// parts render for each, and the kind they read where they render.

describe('the overlay kinds', () => {
  it('render Base UI’s popover’s parts, those their members render, or ours on our own layer', () => {
    const names = (kind: AnyOverlayKind) => Object.keys(kind.parts ?? {})
    expect(POPOVER.parts).toEqual({
      Portal: Popover.Portal,
      Positioner: Popover.Positioner,
      Popup: Popover.Popup,
      Backdrop: Popover.Backdrop,
      Arrow: Popover.Arrow,
      Trigger: Popover.Trigger,
    })
    // Combobox's: no Trigger (its input anchors it), no submenus; its
    // Positioner the one `Combobox.Positioner` wraps (UI-777)
    expect(LIST_POPOVER.parts).toEqual({
      Portal: Popover.Portal,
      Positioner: Popover.Positioner,
      Popup: Popover.Popup,
      Backdrop: Popover.Backdrop,
      Arrow: Popover.Arrow,
    })
    // SuggestionMenu's: no backdrop, no submenus
    expect(names(ANCHORED)).toEqual(['Portal', 'Positioner', 'Popup', 'Arrow'])
    for (const kind of [POPOVER, LIST_POPOVER, ANCHORED]) {
      expect(kind.ownLayer).toBeUndefined()
    }
    for (const kind of [
      LAYER_POPOVER,
      LAYER_COVERING_POPOVER,
      LAYER_ANCHORED,
    ]) {
      expect(kind.parts).toMatchObject({
        Portal: OverlayPortal,
        Positioner: OverlayPositioner,
        Popup: OverlayPopup,
        Backdrop: OverlayBackdrop,
        Arrow: OverlayArrow,
        Trigger: OverlayTrigger,
      })
      expect(kind.ownLayer).toBe(true)
    }
    // A dialog's popup is the member's own
    expect(DIALOG.parts).toBeUndefined()
  })

  it('open their submenus as popovers on the same layer', () => {
    // `SubmenuRoot`'s rule; a dialog's member has no submenus
    const submenuOf = (kind: AnyOverlayKind) => kind.submenu ?? kind
    expect(submenuOf(POPOVER)).toBe(POPOVER)
    expect(submenuOf(LAYER_POPOVER)).toBe(LAYER_POPOVER)
    expect(submenuOf(LAYER_COVERING_POPOVER)).toBe(LAYER_POPOVER)
    expect(submenuOf(LAYER_ANCHORED)).toBe(LAYER_POPOVER)
  })

  it('a submenu opens as its parent kind’s submenus do: a ContextMenu’s as LAYER_POPOVER', () => {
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
    expect(seen.slice(0, 2)).toEqual([LAYER_COVERING_POPOVER, LAYER_POPOVER])
  })

  it('are read where a part renders: its shell’s, Base UI’s popover’s under the published PopupMenuProviders (a root of a consumer’s own), none elsewhere', () => {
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
    render(<Root />)
    expect(seen).toEqual([
      LAYER_POPOVER,
      OverlayPortal,
      POPOVER,
      Popover.Portal,
    ])
    // Outside both, a shared part has no menu root; in a dialog's (whose
    // popup is the member's own), or a kind without it (Combobox's has no
    // trigger), its root has no such part
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Read />)).toThrow(
      'PopupMenu parts must be used within a menu root',
    )
    expect(() =>
      render(
        <OverlayKindContext.Provider value={DIALOG}>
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
        <OverlayKindContext.Provider value={LIST_POPOVER}>
          <ReadTrigger />
        </OverlayKindContext.Provider>,
      ),
    ).toThrow('Trigger is not supported by this menu root')
    error.mockRestore()
  })

  it('a shared part renders its kind’s part', () => {
    // Each needs its own root
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      render(
        <OverlayKindContext.Provider value={LAYER_POPOVER}>
          <PopupMenuPortal />
        </OverlayKindContext.Provider>,
      ),
    ).toThrow(/overlay root/)
    expect(() =>
      render(
        <OverlayKindContext.Provider value={POPOVER}>
          <PopupMenuPortal />
        </OverlayKindContext.Provider>,
      ),
    ).toThrow(/Base UI/)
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
