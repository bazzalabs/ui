'use client'

import { OverlayBackdrop } from './overlay-backdrop.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot, type OverlayRootOwnProps } from './overlay-root.js'
import type { OverlayKind, OverlayParts } from './overlay-shell.js'
import { OverlayTrigger } from './overlay-trigger.js'

// ============================================================================
// The overlay kinds on our own root and layer (UI-774): every popover
// member's (ContextMenu since UI-784, DropdownMenu, Select, Combobox, and
// SuggestionMenu since UI-795). Base UI's popover (`POPOVER`) remains only
// under the published `PopupMenuProviders`. The shared menu parts render
// their parts (`OverlayParts`), which take the props those parts pass Base
// UI's (decision 3).
// ============================================================================

/** Our parts, as the shared menu parts render them (Base UI's props). */
const OWN_PARTS: OverlayParts = {
  get Portal() {
    return OverlayPortal as unknown as OverlayParts['Portal']
  },
  get Positioner() {
    return OverlayPositioner as unknown as OverlayParts['Positioner']
  },
  get Popup() {
    return OverlayPopup as unknown as OverlayParts['Popup']
  },
  get Backdrop() {
    return OverlayBackdrop as unknown as OverlayParts['Backdrop']
  },
  get Arrow() {
    return OverlayArrow as unknown as OverlayParts['Arrow']
  },
  get Trigger() {
    return OverlayTrigger as unknown as OverlayParts['Trigger']
  },
}

/** A menu opened from a trigger, on our own root and layer. */
export const LAYER_POPOVER: OverlayKind<OverlayRootOwnProps> = {
  name: 'popover',
  Root: OverlayRoot,
  parts: OWN_PARTS,
  ownLayer: true,
}

/** A popover whose modal backdrop covers the whole page (a context menu). */
function CoveringOverlayRoot(props: OverlayRootOwnProps) {
  return <OverlayRoot {...props} kind="covering-popover" />
}

/**
 * A menu opened at a point, its modal backdrop covering the page, on our
 * own root and layer: a context menu's. Its submenus are popovers.
 */
export const LAYER_COVERING_POPOVER: OverlayKind<OverlayRootOwnProps> = {
  name: 'popover',
  Root: CoveringOverlayRoot,
  parts: OWN_PARTS,
  submenu: LAYER_POPOVER,
  ownLayer: true,
}

/** An anchored menu's root: never modal. */
function AnchoredOverlayRoot(props: OverlayRootOwnProps) {
  return <OverlayRoot {...props} kind="anchored" modal={false} />
}

/** A menu at a point the member gives, never modal, on our own root. */
export const LAYER_ANCHORED: OverlayKind<OverlayRootOwnProps> = {
  name: 'anchored',
  Root: AnchoredOverlayRoot,
  modal: false,
  parts: OWN_PARTS,
  submenu: LAYER_POPOVER,
  ownLayer: true,
}
