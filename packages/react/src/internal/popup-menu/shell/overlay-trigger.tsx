'use client'

import * as React from 'react'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../../utils/types.js'
import type { OverlayHandle } from './overlay-handle.js'
import { useTriggerHover } from './overlay-hover.js'
import type { OverlayRootStore } from './overlay-root.js'
import { OverlayTriggerPart } from './overlay-trigger-part.js'

// ============================================================================
// Our own popover trigger (UI-772), as Base UI's `Popover.Trigger`: a button
// (Base UI's button rules, `nativeButton`, `disabled`) that toggles its
// popup on a click, notes how it opened it and becomes the trigger it's
// placed against, with Base UI's ARIA and data attributes. Its keys reach
// the popup's layer first (`Escape`, Tab into the open popup). Unwired until
// the members switch (UI-774). It opens on hover with `openOnHover`
// (UI-773), and has Base UI's focus guards beside it (UI-780).
// ============================================================================

export type OverlayTriggerState = {
  /** Whether the popup is open, opened from this trigger. */
  open: boolean
  disabled: boolean
}

export interface OverlayTriggerProps<Payload = unknown>
  extends WithPreventableBaseHandlers<
    ComponentProps<'button', OverlayTrigger.State>
  > {
  /** @default false */
  disabled?: boolean | undefined
  /**
   * Whether it renders a native `<button>` (`render` another element with
   * `false`, which then takes a button's role and keys).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether a mouse resting on it opens its popup, which closes as the
   * pointer leaves it and the popup (Base UI's safe polygon between them).
   * @default false
   */
  openOnHover?: boolean | undefined
  /**
   * How long the mouse rests on it before it opens, with `openOnHover`.
   * @default 300
   */
  delay?: number | undefined
  /**
   * How long after the pointer leaves before it closes, with `openOnHover`.
   * @default 0
   */
  closeDelay?: number | undefined
  /**
   * Its id, on its element too: the root's `triggerId` names it (generated
   * when left out).
   */
  id?: string | undefined
  /**
   * What it gives the popup as it opens it: the root's `children` function
   * gets it while the popup is mounted from it.
   */
  payload?: Payload | undefined
  /**
   * Its root's handle (`createOverlayHandle`), for a trigger rendered
   * outside the root's tree: it opens the root with the same handle.
   */
  handle?: OverlayHandle<Payload> | undefined
}

/**
 * Opens and closes its popup, as Base UI's popover trigger: a click toggles
 * it (`trigger-press`), and a click on another trigger of an open popup
 * opens it there. While its popup is closed, a press notes how it's opening
 * (the pointer's type, or `keyboard` for a key's click) for its focus and
 * modal rules. It registers with its root by its `id` (UI-782): the
 * trigger the popup is open from is its root's active one, which it's
 * placed against, and while the popup is mounted from it, its `payload` is
 * the root's (`useTriggerData`). It has `aria-haspopup="dialog"`,
 * `aria-expanded` (while open from it), `aria-controls` (the popup's id
 * while open from it, or open from none with it the only trigger), and
 * `data-popup-open` (with `data-pressed` when a press opened it).
 *
 * With `openOnHover`, a mouse resting on it for `delay` opens its popup
 * (`trigger-hover`), as Base UI's (`useTriggerHover`); a click within
 * 500ms of that keeps it open, and makes it a click's open (its modal
 * effects come on); a later one closes it.
 *
 * While its popup is mounted from it, Base UI's focus guards sit just
 * before and just after it: Tab onto the one before from the page, or
 * Shift+Tab off the trigger, closes the popup.
 *
 * The consumer's handlers run first, and its `preventBaseUIHandler()` skips
 * the trigger's toggle and its button keys, as Base UI's (so a member's
 * press-close, `useTriggerPressClose`, keeps a click from reopening it).
 * The keys reach the popup's layer whatever the consumer does: an `Escape`
 * it closes on mustn't reach a dialog it's in, and Tab into the open popup
 * is its focus order, which Base UI's focus guards give whatever a handler
 * does.
 */
export const OverlayTrigger = /* @__PURE__ */ React.forwardRef(
  function OverlayTrigger(
    props: OverlayTrigger.Props,
    forwardedRef: React.ForwardedRef<HTMLButtonElement>,
  ) {
    const { openOnHover = false, delay, closeDelay, ...rest } = props
    // Its hover open, with its own settings
    function useHover(
      store: OverlayRootStore,
      element: HTMLElement | null,
      disabled: boolean,
    ) {
      return useTriggerHover(store, element, {
        openOnHover,
        delay,
        closeDelay,
        disabled,
      })
    }
    return OverlayTriggerPart(
      {
        ...rest,
        useHover,
        hoverElement: openOnHover,
        outerGuards: true,
        pressedAttribute: true,
      },
      forwardedRef,
    )
  },
) as OverlayTriggerComponent

/** The trigger, typed by the payload its handle carries. */
type OverlayTriggerComponent = <Payload = unknown>(
  props: OverlayTrigger.Props<Payload> & React.RefAttributes<HTMLButtonElement>,
) => React.ReactElement | null

export namespace OverlayTrigger {
  export type State = OverlayTriggerState
  export interface Props<Payload = unknown>
    extends OverlayTriggerProps<Payload> {}
}
