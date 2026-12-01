'use client'

import { OverlayBackdrop } from './overlay-backdrop.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot, type OverlayRootOwnProps } from './overlay-root.js'
import type { OverlayKind, OverlayParts } from './overlay-shell.js'
import { OverlayTrigger } from './overlay-trigger.js'

// ============================================================================
// The popover kind whose trigger may open on hover (UI-773): DropdownMenu's
// and Select's `openOnHover`. A module of its own (UI-733), so the members
// on `layer-kinds.tsx`'s kinds ship none of the hover open
// (`overlay-hover-imports.test.ts`).
// ============================================================================

/** Our parts, with the hover open, as the shared menu parts render them. */
const OWN_PARTS: OverlayParts = {
  get Portal() {
    return OverlayPortal
  },
  get Positioner() {
    return OverlayPositioner
  },
  get Popup() {
    return OverlayPopup
  },
  get Backdrop() {
    return OverlayBackdrop
  },
  get Arrow() {
    return OverlayArrow
  },
  get Trigger() {
    return OverlayTrigger
  },
}

/**
 * A menu opened from a trigger that may open on hover, on our own root and
 * layer (DropdownMenu, and its submenus, and Select).
 */
export const LAYER_POPOVER: OverlayKind<OverlayRootOwnProps> = {
  name: 'popover',
  Root: OverlayRoot,
  parts: OWN_PARTS,
  ownLayer: true,
}
