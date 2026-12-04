'use client'

import { platform } from '@base-ui/utils/platform'
import { type LayerOpenType, REASONS } from '@bazza-ui/menu-core'
import * as React from 'react'
import { useInBaseUIComposite } from '../../../utils/base-ui-composite.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../utils/resolve-state-props.js'
import {
  preventedBeforePart,
  thenAlways,
  usePart,
} from '../../../utils/use-part.js'
import { buttonHandlers } from './overlay-button.js'
import { useOverlayHandleStore } from './overlay-handle-store.js'
import type { TriggerHoverProps } from './overlay-hover.js'
import { type OverlayRootStore, useMaybeOverlayRoot } from './overlay-root.js'
import type {
  OverlayTriggerProps,
  OverlayTriggerState,
} from './overlay-trigger.js'
import { useTriggerData } from './overlay-triggers.js'

// ============================================================================
// What our triggers share (UI-700): a popover's (`OverlayTrigger`, with its
// hover open and Base UI's focus guards beside it) and a dialog's
// (`OverlayDialogTrigger`, with neither, as Base UI's `Dialog.Trigger`). A
// trigger's hover open is its own hook, so a dialog's trigger ships none of
// it (`overlay-hover.ts` makes its root's hover controller).
// ============================================================================

/** A trigger's props but its hover open's. */
export type OverlayTriggerPartProps<Payload = unknown> = Omit<
  OverlayTriggerProps<Payload>,
  'openOnHover' | 'delay' | 'closeDelay'
>

/**
 * A trigger's hover open, for its root's store and element: its props while
 * it's on, else `null`. Called as a hook, in every render.
 */
export type UseTriggerHover = (
  store: OverlayRootStore,
  element: HTMLElement | null,
  disabled: boolean,
) => TriggerHoverProps | null

/** Its keys while no root's layer is there to hear them. */
const NO_KEYS = () => {}

/** Its attributes while open: `data-pressed` too when a press opened it. */
const OPEN_ATTRIBUTES = { 'data-popup-open': '' }
const PRESSED_ATTRIBUTES = { 'data-popup-open': '', 'data-pressed': '' }
const openedByPress = {
  open: (value: unknown) => (value ? PRESSED_ATTRIBUTES : null),
}
const opened = { open: (value: unknown) => (value ? OPEN_ATTRIBUTES : null) }

export interface OverlayTriggerPartOwnProps {
  /** Its hover open: a popover's trigger's, or none (a dialog's). */
  useHover: UseTriggerHover
  /** Whether Base UI's focus guards go beside it (a popover's trigger). */
  outerGuards: boolean
  /**
   * Whether it has `data-pressed` while a press opened its popup, as Base
   * UI's popover trigger (a dialog's has none).
   */
  pressedAttribute: boolean
}

/**
 * A trigger's element, as Base UI's popover and dialog triggers render it
 * (`OverlayTrigger` says how it behaves): its toggle, its button rules, its
 * registration with its root by its `id`, its ARIA and data attributes, its
 * keys handed to its root's layer, its hover open (`useHover`), and, with
 * `outerGuards`, Base UI's focus guards beside it while its popup is
 * mounted from it. Called from a trigger part's render, its hooks the
 * part's: no component of its own.
 */
export function OverlayTriggerPart(
  props: OverlayTriggerPart.Props,
  forwardedRef: React.ForwardedRef<HTMLButtonElement>,
): React.ReactElement {
  const {
    useHover,
    outerGuards,
    pressedAttribute,
    render,
    className,
    style,
    disabled: disabledProp = false,
    nativeButton = true,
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
  const guardsOfLayer = outerGuards ? (layerParts?.outerGuards ?? null) : null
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
  const hover = useHover(store, element, disabled)
  const composite = useInBaseUIComposite()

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
      pressedAttribute && openReason === REASONS.triggerPress
        ? openedByPress
        : opened,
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
      // while disabled. Inside a Base UI composite, the composite's roving
      // focus owns its `tabIndex`, and a native button has `aria-disabled`
      // too (`useFocusableWhenDisabled`). What it doesn't set is left out,
      // not `undefined`, so a `render` element's own (a `Toolbar.Button`'s)
      // stays
      type: nativeButton ? 'button' : undefined,
      role: nativeButton ? undefined : 'button',
      ...(!composite && { tabIndex: !nativeButton && disabled ? -1 : 0 }),
      ...(nativeButton && { disabled }),
      ...((nativeButton ? composite : disabled) && {
        'aria-disabled': disabled,
      }),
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
  const guards = mountedHere ? guardsOfLayer : null
  return (
    <>
      {guards && <span {...guards.beforeTrigger} />}
      {trigger}
      {guards && <span {...guards.afterTrigger} />}
    </>
  )
}

export namespace OverlayTriggerPart {
  export type State = OverlayTriggerState
  export interface Props
    extends OverlayTriggerPartProps,
      OverlayTriggerPartOwnProps {}
}
