'use client'

import * as React from 'react'
import {
  OverlayPopoverPopup,
  type OverlayPopupProps,
  type OverlayPopupState,
} from './overlay-popover-popup.js'
import type { OverlayTrigger } from './overlay-trigger.js'
import { OverlayTriggerPart } from './overlay-trigger-part.js'

// ============================================================================
// Our popover popup and trigger, without the hover open (UI-733). A root
// opens on hover only from a trigger with `openOnHover` (`OverlayTrigger`,
// `overlay-hover.ts` makes its root's hover controller); the popup's side of
// it listens on the popup for that controller. The kinds of the members none
// of whose triggers opens on hover (Combobox, SuggestionMenu, ContextMenu),
// and the submenus of those hoverless kinds, render these, so those members
// ship none of the hover open (`overlay-hover.ts`, menu-core's
// `HoverOpenController` and its safe polygon). `OverlayPopup` and
// `OverlayTrigger` are these with it; DropdownMenu's submenus, on
// `LAYER_POPOVER`, render those.
// ============================================================================

/** A popup in no hover open. */
function useNoPopupHover() {}

/**
 * `OverlayPopup` without the hover open: its root's popup, for a root none
 * of whose triggers opens on hover. Its render function keeps
 * `OverlayPopup`'s name, as React DevTools shows it.
 */
export const OverlayHoverlessPopup = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayHoverlessPopup.Props
>(function OverlayPopup(props, forwardedRef) {
  return OverlayPopoverPopup(props, forwardedRef, useNoPopupHover)
})

export namespace OverlayHoverlessPopup {
  export type State = OverlayPopupState
  export interface Props extends OverlayPopupProps {}
}

/** A trigger that opens on no hover. */
function useNoTriggerHover() {
  return null
}

/**
 * `OverlayTrigger` without the hover open: it takes its props, and its
 * `openOnHover`, `delay` and `closeDelay` do nothing. Its render function
 * keeps `OverlayTrigger`'s name, as React DevTools shows it.
 */
export const OverlayHoverlessTrigger = /* @__PURE__ */ React.forwardRef(
  function OverlayTrigger(
    props: OverlayHoverlessTrigger.Props,
    forwardedRef: React.ForwardedRef<HTMLButtonElement>,
  ) {
    const { openOnHover, delay, closeDelay, ...rest } = props
    return OverlayTriggerPart(
      {
        ...rest,
        useHover: useNoTriggerHover,
        hoverElement: false,
        outerGuards: true,
        pressedAttribute: true,
      },
      forwardedRef,
    )
  },
) as typeof OverlayTrigger

export namespace OverlayHoverlessTrigger {
  export type State = OverlayTrigger.State
  export interface Props<Payload = unknown>
    extends OverlayTrigger.Props<Payload> {}
}
