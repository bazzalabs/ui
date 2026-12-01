'use client'

import * as React from 'react'
import { usePopupHover } from './overlay-hover.js'
import {
  OverlayPopoverPopup,
  type OverlayPopupProps,
  type OverlayPopupState,
} from './overlay-popover-popup.js'

export type {
  OverlayPopupProps,
  OverlayPopupState,
} from './overlay-popover-popup.js'
export type {
  InteractionType,
  OverlayFocusTarget,
} from './overlay-popup-part.js'

// ============================================================================
// Our own popover popup (UI-772), as Base UI's `Popover.Popup` with its
// focus manager: a `dialog` its root's layer holds (its keys, its presses,
// focus moving in as it opens and back once it closes), with Base UI's
// presence attributes and its focus guards beside it (`OverlayPopupPart`),
// placed by its positioner and in its root's hover open
// (`OverlayHoverlessPopup` is it without the hover open).
// ============================================================================

/**
 * Its root's popup, as Base UI's popover popup (`OverlayPopoverPopup`),
 * its root's hover open told of the pointer on it.
 */
export const OverlayPopup = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayPopup.Props
>(function OverlayPopup(props, forwardedRef) {
  return OverlayPopoverPopup(props, forwardedRef, usePopupHover)
})

export namespace OverlayPopup {
  export type State = OverlayPopupState
  export interface Props extends OverlayPopupProps {}
}
