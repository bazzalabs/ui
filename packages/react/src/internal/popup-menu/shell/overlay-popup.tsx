'use client'

import type {
  InstantType,
  PlacementAlign,
  PlacementSide,
  TransitionStatus,
} from '@bazza-ui/menu-core'
import * as React from 'react'
import { usePopupHover } from './overlay-hover.js'
import {
  OverlayPopupPart,
  type OverlayPopupPartProps,
  type PopupStateAttributes,
} from './overlay-popup-part.js'
import { useOverlayPlacement } from './overlay-positioner.js'
import { useOverlayRoot } from './overlay-root.js'

export type {
  InteractionType,
  OverlayFocusTarget,
} from './overlay-popup-part.js'

// ============================================================================
// Our own popover popup (UI-772), as Base UI's `Popover.Popup` with its
// focus manager: a `dialog` its root's layer holds (its keys, its presses,
// focus moving in as it opens and back once it closes), with Base UI's
// presence attributes and its focus guards beside it (`OverlayPopupPart`),
// placed by its positioner and in its root's hover open.
// ============================================================================

export type OverlayPopupState = {
  open: boolean
  side: PlacementSide
  /** Its alignment, as Base UI's popup's: a `list-start` placement's is `start`. */
  align: PlacementAlign
  instant: InstantType
  transitionStatus: TransitionStatus
}

export interface OverlayPopupProps
  extends OverlayPopupPartProps<OverlayPopup.State> {}

const popupStateAttributes: PopupStateAttributes = {
  open: (value: unknown): Record<string, string> =>
    value ? { 'data-open': '' } : { 'data-closed': '' },
  transitionStatus: (value: unknown): Record<string, string> | null =>
    value === 'starting'
      ? { 'data-starting-style': '' }
      : value === 'ending'
        ? { 'data-ending-style': '' }
        : null,
}

/**
 * Its root's popup, as Base UI's popover popup (`OverlayPopupPart`), with
 * `data-open` or `data-closed`, the starting and ending styles (its
 * transitions off while starting), `data-instant`, `data-side` and
 * `data-align`, its root's hover open told of the pointer on it.
 */
export const OverlayPopup = React.forwardRef<
  HTMLDivElement,
  OverlayPopup.Props
>(function OverlayPopup(props, forwardedRef) {
  const store = useOverlayRoot()
  const { side, align } = useOverlayPlacement()
  const open = store.useState('open')
  const transitionStatus = store.useState('transitionStatus')
  const instant = store.useState('instant')
  usePopupHover(store)
  const state: OverlayPopupState = {
    open,
    side,
    // Only a positioner handed `list-start` itself places so: the shared one
    // places `start`, moved by its own offset, and marks itself `list-start`
    align: align === 'list-start' ? 'start' : align,
    instant,
    transitionStatus,
  }
  return OverlayPopupPart(
    { ...props, state, stateAttributesMapping: popupStateAttributes },
    forwardedRef,
  )
})

export namespace OverlayPopup {
  export type State = OverlayPopupState
  export interface Props extends OverlayPopupProps {}
}
