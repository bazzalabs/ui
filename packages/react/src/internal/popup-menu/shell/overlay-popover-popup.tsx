'use client'

import type {
  InstantType,
  PlacementAlign,
  PlacementSide,
  TransitionStatus,
} from '@bazza-ui/menu-core'
import type * as React from 'react'
import {
  OverlayPopupPart,
  type OverlayPopupPartProps,
  type PopupStateAttributes,
} from './overlay-popup-part.js'
import { useOverlayPlacement } from './overlay-positioner.js'
import { type OverlayRootStore, useOverlayRoot } from './overlay-root.js'

// ============================================================================
// What our popover popups share (UI-733): the popup with the hover open
// (`OverlayPopup`, `overlay-popup.tsx`) and without it
// (`OverlayHoverlessPopup`, `overlay-hoverless.tsx`) render the same popup,
// and differ only in the hook that tells their root's hover open of the
// pointer on it. Neither variant's module imports the other's, and this one
// imports no hover open.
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
  extends OverlayPopupPartProps<OverlayPopupState> {}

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

/** The popup's side of its root's hover open, or none. Called as a hook. */
export type UsePopupHover = (store: OverlayRootStore) => void

/**
 * Its root's popup, as Base UI's popover popup (`OverlayPopupPart`), with
 * `data-open` or `data-closed`, the starting and ending styles (its
 * transitions off while starting), `data-instant`, `data-side` and
 * `data-align`; `useHover` tells its root's hover open of the pointer on
 * it. What `OverlayPopup` and `OverlayHoverlessPopup` render.
 */
export function OverlayPopoverPopup(
  props: OverlayPopupProps,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
  useHover: UsePopupHover,
) {
  const store = useOverlayRoot()
  const { side, align } = useOverlayPlacement()
  const open = store.useState('open')
  const transitionStatus = store.useState('transitionStatus')
  const instant = store.useState('instant')
  useHover(store)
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
}
