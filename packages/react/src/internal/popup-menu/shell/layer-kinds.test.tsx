import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from '../../../context-menu/index.js'
import { ContextMenuRootOfKind } from '../../../context-menu/root/root.js'
import { PopupMenuPortal } from '../components/portal/portal.js'
import { DIALOG } from './dialog.js'
import {
  LAYER_ANCHORED,
  LAYER_COVERING_POPOVER,
  LAYER_POPOVER,
} from './layer-kinds.js'
import { OverlayBackdrop } from './overlay-backdrop.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import {
  ANCHORED,
  type AnyOverlayKind,
  type OverlayKind,
  OverlayKindContext,
  type OverlayTreeElements,
  POPOVER,
  useMaybeOverlayKind,
  useOverlayParts,
} from './overlay-shell.js'
import { OverlayTrigger } from './overlay-trigger.js'

// The overlay kinds' parts and submenus (UI-774): what the shared menu
// parts render for each, and the kind they read where they render.

describe('the overlay kinds', () => {
  it('render ours on our own layer; Base UI’s kinds leave the shared parts their own', () => {
    for (const kind of [POPOVER, ANCHORED]) {
      expect(kind.parts).toBeUndefined()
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
    // `SubmenuRoot`'s rule
    const submenuOf = (kind: AnyOverlayKind) =>
      kind.submenu ?? (kind.ownLayer ? kind : POPOVER)
    expect(submenuOf(POPOVER)).toBe(POPOVER)
    expect(submenuOf(ANCHORED)).toBe(POPOVER)
    expect(submenuOf(DIALOG)).toBe(POPOVER)
    expect(submenuOf(LAYER_POPOVER)).toBe(LAYER_POPOVER)
    expect(submenuOf(LAYER_COVERING_POPOVER)).toBe(LAYER_POPOVER)
    expect(submenuOf(LAYER_ANCHORED)).toBe(LAYER_POPOVER)
  })

  it('are read where a part renders: its shell’s parts, none for Base UI’s kinds or outside a shell (a root of the published engine’s own)', () => {
    const seen: unknown[] = []
    function Read() {
      seen.push(useMaybeOverlayKind(), useOverlayParts())
      return null
    }
    render(<Read />)
    render(
      <OverlayKindContext.Provider value={LAYER_POPOVER}>
        <Read />
      </OverlayKindContext.Provider>,
    )
    render(
      <OverlayKindContext.Provider value={DIALOG}>
        <Read />
      </OverlayKindContext.Provider>,
    )
    expect(seen).toEqual([
      null,
      null,
      LAYER_POPOVER,
      LAYER_POPOVER.parts,
      DIALOG,
      null,
    ])
  })

  it('a shared part renders its kind’s part, else Base UI’s', () => {
    // Base UI's portal needs its root
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      render(
        <OverlayKindContext.Provider value={LAYER_POPOVER}>
          <PopupMenuPortal />
        </OverlayKindContext.Provider>,
      ),
    ).toThrow(/overlay root/)
    expect(() => render(<PopupMenuPortal />)).toThrow(/Base UI/)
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
    for (const kind of kinds) {
      render(
        <ContextMenuRootOfKind kind={kind} closeOnOutsidePress="click">
          <ContextMenu.Trigger data-testid="trigger" />
        </ContextMenuRootOfKind>,
      )
    }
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
