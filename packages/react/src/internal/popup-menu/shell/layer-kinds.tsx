'use client'

import { OverlayBackdrop } from './overlay-backdrop.js'
import {
  OverlayHoverlessPopup,
  OverlayHoverlessTrigger,
} from './overlay-hoverless.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot, type OverlayRootOwnProps } from './overlay-root.js'
import type { OverlayKind, OverlayParts } from './overlay-shell.js'

// ============================================================================
// The overlay kinds on our own root and layer (UI-774): every popover
// member's (ContextMenu since UI-784, DropdownMenu, Select, Combobox, and
// SuggestionMenu since UI-795; Base UI's popover, `POPOVER`, is gone since
// UI-798). The shared menu parts render their parts (`OverlayParts`), and
// take their props (decision 3). These open on no hover (UI-733): no
// trigger of their members opens on hover, so they ship none of the hover
// open; `LAYER_POPOVER` (`layer-kinds-hover.tsx`) is the one whose trigger
// may (DropdownMenu's and Select's `openOnHover`).
// ============================================================================

/** Our parts, without the hover open, as the shared menu parts render them. */
const HOVERLESS_PARTS: OverlayParts = {
  get Portal() {
    return OverlayPortal
  },
  get Positioner() {
    return OverlayPositioner
  },
  get Popup() {
    return OverlayHoverlessPopup
  },
  get Backdrop() {
    return OverlayBackdrop
  },
  get Arrow() {
    return OverlayArrow
  },
  get Trigger() {
    return OverlayHoverlessTrigger
  },
}

/**
 * A menu opened from a trigger that opens on no hover, on our own root and
 * layer: Combobox's, and the submenus of the kinds below.
 */
export const LAYER_HOVERLESS_POPOVER: OverlayKind<OverlayRootOwnProps> = {
  name: 'popover',
  Root: OverlayRoot,
  parts: HOVERLESS_PARTS,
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
  parts: HOVERLESS_PARTS,
  submenu: LAYER_HOVERLESS_POPOVER,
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
  parts: HOVERLESS_PARTS,
  submenu: LAYER_HOVERLESS_POPOVER,
  ownLayer: true,
}
