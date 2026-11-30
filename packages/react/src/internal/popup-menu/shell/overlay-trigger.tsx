'use client'

import { platform } from '@base-ui/utils/platform'
import { type LayerOpenType, REASONS } from '@bazza-ui/menu-core'
import * as React from 'react'
import {
  resolveClassName,
  resolveStyle,
} from '../../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../../utils/types.js'
import {
  preventedBeforePart,
  thenAlways,
  usePart,
} from '../../../utils/use-part.js'
import { buttonHandlers } from './overlay-button.js'
import { type OverlayHandle, useOverlayHandleStore } from './overlay-handle.js'
import { useTriggerHover } from './overlay-hover.js'
import { useMaybeOverlayRoot } from './overlay-root.js'
import { useTriggerData } from './overlay-triggers.js'

// ============================================================================
// Our own popover trigger (UI-772), as Base UI's `Popover.Trigger`: a button
// (Base UI's button rules, `nativeButton`, `disabled`) that toggles its
// popup on a click, notes how it opened it and becomes the trigger it's
// placed against, with Base UI's ARIA and data attributes. Its keys reach
// the popup's layer first (`Escape`, Tab into the open popup). Unwired until
// the members switch (UI-774). It opens on hover with `openOnHover`
// (UI-773), and has Base UI's focus guards beside it (UI-780).
// ============================================================================

export interface OverlayTriggerState extends Record<string, unknown> {
  /** Whether the popup is open, opened from this trigger. */
  open: boolean
  disabled: boolean
}

export interface OverlayTriggerProps<Payload = unknown>
  extends ComponentProps<'button', OverlayTrigger.State> {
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

/** Its keys while no root's layer is there to hear them. */
const NO_KEYS = () => {}

/** Its attributes while open: `data-pressed` too when a press opened it. */
const OPEN_ATTRIBUTES = { 'data-popup-open': '' }
const PRESSED_ATTRIBUTES = { 'data-popup-open': '', 'data-pressed': '' }
const openedByPress = {
  open: (value: unknown) => (value ? PRESSED_ATTRIBUTES : null),
}
const opened = { open: (value: unknown) => (value ? OPEN_ATTRIBUTES : null) }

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
export const OverlayTrigger = React.forwardRef(function OverlayTrigger(
  props: OverlayTrigger.Props,
  forwardedRef: React.ForwardedRef<HTMLButtonElement>,
) {
  const {
    render,
    className,
    style,
    disabled: disabledProp = false,
    nativeButton = true,
    openOnHover = false,
    delay,
    closeDelay,
    id: idProp,
    payload,
    handle,
    ...rest
  } = props
  // Its handle's store (the attached root's, else its stand-in), else the
  // root it renders in, as Base UI's trigger finds its store
  const handleStore = useOverlayHandleStore(handle)
  const rootStore = useMaybeOverlayRoot()
  const store = handleStore ?? rootStore
  if (!store) {
    throw new Error(
      'A popover trigger must be used within its overlay root, or be given its handle',
    )
  }
  // Its root's layer's, published on the store: a trigger outside the
  // root's tree has them too; none while no root is attached
  // Its own `disabled`, or, outside its root (a handle's), its root's as
  // that root last committed it: inside, the member passes its root's in
  // the commit that changes it
  const rootDisabled = store.useState('disabled')
  const disabled = disabledProp || (store !== rootStore && rootDisabled)
  const layerParts = store.useState('layerParts')
  const layerKeyDown = layerParts?.triggerProps.onKeyDown ?? NO_KEYS
  const outerGuards = layerParts?.outerGuards ?? null
  const generatedId = React.useId()
  const id = idProp ?? generatedId
  const [element, setElement] = React.useState<HTMLElement | null>(null)
  const openReason = store.useState('openReason')
  const openedHere = store.useState('isOpenedByTrigger', id)
  const popupId = store.useState('triggerPopupId', id)
  // Registered by its id; while mounted from it, its element and payload
  // are the root's. Unmounting, it stays the one the popup is open from, as
  // Base UI's: no other trigger takes it over
  const registration = useTriggerData(store, id, payload)
  const { mountedHere } = registration
  const hover = useTriggerHover(store, element, {
    openOnHover,
    delay,
    closeDelay,
    disabled,
  })

  // How a click was made: Chromium's click is a `PointerEvent`; else the
  // press before it says (Base UI's `useEnhancedClickHandler`)
  const pointerType = React.useRef('')
  const own = React.useMemo(() => {
    const button = buttonHandlers({ disabled, native: nativeButton })
    const noteOpenMethod = (method: string) => {
      store.setOpenMethod(
        (method || (platform.os.ios ? 'touch' : '')) as LayerOpenType,
      )
    }
    return {
      onPointerDown(event: React.PointerEvent) {
        hover?.onPointerDown(event)
        button.onPointerDown(event)
        if (disabled || preventedBeforePart(event)) return
        pointerType.current = event.pointerType
        noteOpenMethod(event.pointerType)
      },
      onClick(event: React.MouseEvent) {
        button.onClick(event)
        if (disabled) return
        const native = event.nativeEvent
        const type =
          event.detail === 0
            ? 'keyboard'
            : 'pointerType' in native
              ? (native as PointerEvent).pointerType
              : pointerType.current
        pointerType.current = ''
        noteOpenMethod(type)
        const self = event.currentTarget
        const { open: isOpen, triggerElement: from } = store.state
        // A click soon after a hover opened it keeps it open (Base UI's
        // patient click)
        const sticks = isOpen && from === self && !!store.hover?.sticks()
        // A press on another trigger of the open popup opens it there
        const next = !isOpen || from !== self || sticks
        // Not canceled, the popup is open from it now (`requestOpenChange`)
        store.requestOpenChange(next, REASONS.triggerPress, native, self)
      },
      onKeyDown: button.onKeyDown,
      onKeyUp: button.onKeyUp,
    }
  }, [disabled, nativeButton, store, hover])

  const state: OverlayTriggerState = { open: openedHere, disabled }
  const trigger = usePart({
    render,
    ref: [forwardedRef, registration.ref, setElement],
    state,
    stateAttributesMapping:
      openReason === REASONS.triggerPress ? openedByPress : opened,
    props: {
      onPointerDown: own.onPointerDown,
      onPointerEnter: hover?.onPointerEnter,
      onMouseMove: hover?.onMouseMove,
      onClick: own.onClick,
      onKeyDown: own.onKeyDown,
      onKeyUp: own.onKeyUp,
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
    },
    // Its own attributes first: the consumer's go over them, as over Base
    // UI's trigger's
    consumer: {
      // Base UI's button rules: a native button's `type` and `disabled`,
      // another element's `role` and `aria-disabled`, out of Tab's order
      // while disabled
      type: nativeButton ? 'button' : undefined,
      role: nativeButton ? undefined : 'button',
      tabIndex: !nativeButton && disabled ? -1 : 0,
      disabled: nativeButton ? disabled : undefined,
      'aria-disabled': !nativeButton && disabled ? true : undefined,
      id,
      // Base UI's mark of a click trigger: a Base UI popup open elsewhere
      // leaves a press on it to its outside press, not its focus-out
      'data-base-ui-click-trigger': '',
      'aria-haspopup': 'dialog',
      'aria-expanded': openedHere,
      'aria-controls': popupId,
      ...rest,
      // A disabled button calls none of the consumer's press and key
      // handlers, as Base UI's
      onClick: disabled ? undefined : rest.onClick,
      onMouseDown: disabled ? undefined : rest.onMouseDown,
      onPointerDown: disabled ? undefined : rest.onPointerDown,
      onKeyUp: disabled ? undefined : rest.onKeyUp,
      // Kept: the layer hears its keys whatever the consumer's handler does
      onKeyDown: disabled
        ? undefined
        : thenAlways(rest.onKeyDown, layerKeyDown),
    },
    defaultTagName: 'button',
  })
  // Base UI's guards around the trigger its popup is mounted from: the
  // trigger stays the same element as they come and go
  const guards = mountedHere ? outerGuards : null
  return (
    <>
      {guards && <span {...guards.beforeTrigger} />}
      {trigger}
      {guards && <span {...guards.afterTrigger} />}
    </>
  )
}) as OverlayTriggerComponent

/** The trigger, typed by the payload its handle carries. */
type OverlayTriggerComponent = <Payload = unknown>(
  props: OverlayTrigger.Props<Payload> & React.RefAttributes<HTMLButtonElement>,
) => React.ReactElement | null

export namespace OverlayTrigger {
  export type State = OverlayTriggerState
  export interface Props<Payload = unknown>
    extends OverlayTriggerProps<Payload> {}
}
