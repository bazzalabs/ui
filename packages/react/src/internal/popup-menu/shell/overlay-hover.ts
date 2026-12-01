'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import {
  HOVER_OPEN_DELAY,
  HoverOpenController,
  REASONS,
} from '@bazza-ui/menu-core'
import * as React from 'react'
import { isHTMLElement, isNode } from '../layer/dom-environment.js'
import type { OverlayRootStore } from './overlay-root.js'

// ============================================================================
// The DOM's side of a popover's hover open (UI-773): the trigger's and the
// popup's events, sent to its root's `HoverOpenController`, as Base UI's
// hover interactions hear them. Base UI listens to the trigger's and the
// popup's `mouseenter` and `mouseleave` natively, and takes the trigger's
// `pointerenter`, `pointerdown` and `mousemove` as props (a consumer's
// `preventBaseUIHandler()` skips them): so does this.
// ============================================================================

export interface TriggerHoverSettings {
  /** Whether a hover over it opens its popup. */
  readonly openOnHover: boolean
  /** How long the pointer rests on it first. @default 300 */
  readonly delay?: number | undefined
  /** How long after the pointer leaves before it closes. @default 0 */
  readonly closeDelay?: number | undefined
  readonly disabled: boolean
}

/** The trigger's props for its hover open, while it opens on hover. */
export interface TriggerHoverProps {
  onPointerEnter: (event: React.PointerEvent) => void
  onPointerDown: (event: React.PointerEvent) => void
  onMouseMove: (event: React.MouseEvent) => void
}

/**
 * Its root's hover open, made the first time a trigger asks: its timers on
 * the root's clock, the popup's side and rects from its positioner (Base
 * UI's floating element), its open changes asked of the root
 * (`trigger-hover`).
 */
function ensureHover(store: OverlayRootStore): HoverOpenController<Element> {
  store.hover ??= new HoverOpenController<Element>({
    clock: store.context.clock,
    onOpenChange: (open, event, trigger) => {
      store.requestOpenChange(
        open,
        REASONS.triggerHover,
        event as Event,
        trigger,
      )
    },
    isOpen: () => store.state.open,
    isClosing: () => store.state.transitionStatus === 'ending',
    activeTrigger: () => store.state.triggerElement,
    side: () => store.context.placedSide,
    rects: () => {
      const trigger = store.state.triggerElement
      const floating = store.floating()
      if (!trigger || !floating) return null
      return {
        trigger: trigger.getBoundingClientRect(),
        popup: floating.getBoundingClientRect(),
      }
    },
    hasOpenChild: () => store.context.layer?.hasNestedOpen() ?? false,
    listen: (onMove) => {
      const doc = (store.state.triggerElement ?? store.floating())
        ?.ownerDocument
      if (!doc) return () => {}
      const listener = (event: MouseEvent) => {
        onMove({
          type: 'move',
          point: { x: event.clientX, y: event.clientY },
          over: store.pointerOver(event.target),
        })
      }
      doc.addEventListener('mousemove', listener)
      return () => doc.removeEventListener('mousemove', listener)
    },
  })
  return store.hover
}

/** Base UI's `isInteractiveElement`. */
const INTERACTIVE =
  'button,a[href],[role="button"],select,[tabindex]:not([tabindex="-1"]),' +
  "input:not([type='hidden']):not([disabled])," +
  "[contenteditable]:not([contenteditable='false']),textarea:not([disabled])"

/**
 * A trigger's hover open, as Base UI's popover trigger's
 * (`useHoverReferenceInteraction`): on while it opens on hover, isn't
 * disabled, and its popup isn't open from a touch's press. It sends its
 * root's controller its pointer's type, the mouse entering, moving over and
 * leaving it; returns its props for the ones Base UI takes as props, `null`
 * while it's off.
 */
export function useTriggerHover(
  store: OverlayRootStore,
  element: HTMLElement | null,
  settings: TriggerHoverSettings,
): TriggerHoverProps | null {
  const {
    openOnHover,
    delay = HOVER_OPEN_DELAY,
    closeDelay = 0,
    disabled,
  } = settings
  const openMethod = store.useState('openMethod')
  const openReason = store.useState('openReason')
  const enabled =
    !disabled &&
    openOnHover &&
    (openMethod !== 'touch' || openReason !== REASONS.triggerPress)

  // Its own settings, as Base UI's trigger keeps them: its delays, and
  // whether the popup's side is on while it's open from it
  useIsoLayoutEffect(() => {
    if (!openOnHover || !element) return undefined
    const hover = ensureHover(store)
    hover.setTrigger(element, {
      delay,
      closeDelay,
      enabled,
      popup: !disabled,
    })
    return () => hover.removeTrigger(element)
  }, [store, element, openOnHover, delay, closeDelay, enabled, disabled])

  // Its `mouseenter` and `mouseleave`, natively, as Base UI's
  React.useEffect(() => {
    const hover = store.hover
    if (!enabled || !hover || !element) return undefined
    const onEnter = (event: MouseEvent) => {
      hover.send({ type: 'trigger.enter', trigger: element, event })
    }
    const onLeave = (event: MouseEvent) => {
      hover.send({
        type: 'trigger.leave',
        trigger: element,
        event,
        point: { x: event.clientX, y: event.clientY },
        intoTrigger: store.inTrigger(event.relatedTarget),
        intoPopup: store.pointerOver(event.relatedTarget) === 'popup',
      })
    }
    element.addEventListener('mouseenter', onEnter)
    element.addEventListener('mouseleave', onLeave)
    return () => {
      element.removeEventListener('mouseenter', onEnter)
      element.removeEventListener('mouseleave', onLeave)
    }
  }, [store, element, enabled])

  return React.useMemo(() => {
    if (!enabled) return null
    const notePointer = (event: React.PointerEvent) => {
      store.hover?.send({
        type: 'trigger.pointer',
        pointerType: event.pointerType,
      })
    }
    return {
      onPointerEnter: notePointer,
      onPointerDown: notePointer,
      onMouseMove(event: React.MouseEvent) {
        store.hover?.send({
          type: 'trigger.move',
          trigger: event.currentTarget,
          event: event.nativeEvent,
          movement: event.movementX ** 2 + event.movementY ** 2,
        })
      },
    }
  }, [store, enabled])
}

/**
 * The popup's side of its root's hover open, as Base UI's popover popup's
 * (`useHoverFloatingInteraction`), on its floating element (the
 * positioner, else the popup): the mouse entering and leaving it, and a
 * press inside on an element that opens a popup of its own (which keeps a
 * hover's open from closing as the pointer leaves). It listens while the
 * element is there, and tells the root's controller if it has one by then
 * (a trigger may make it after the popup mounts, kept mounted); the
 * controller reads whether the trigger it's open from has it on.
 */
export function usePopupHover(store: OverlayRootStore): void {
  const positioner = store.useState('positionerElement')
  const popup = store.useState('popupElement')
  const floating = positioner ?? popup
  const layer = store.context.layer
  React.useEffect(() => {
    if (!floating) return undefined
    const onEnter = () => {
      store.hover?.send({ type: 'popup.enter' })
    }
    const onLeave = (event: MouseEvent) => {
      const related = event.relatedTarget
      store.hover?.send({
        type: 'popup.leave',
        event,
        point: { x: event.clientX, y: event.clientY },
        intoTrigger: store.inTrigger(related),
        // Into a layer nested in it, open in a portal of its own
        intoChild:
          isNode(related) &&
          !floating.contains(related) &&
          (layer?.contains(related) ?? false),
      })
    }
    const onPress = (event: PointerEvent) => {
      const target = isHTMLElement(event.target) ? event.target : null
      store.hover?.send({
        type: 'popup.press',
        opensPopup:
          target?.closest(INTERACTIVE) != null &&
          target.closest('[aria-haspopup]') != null,
      })
    }
    floating.addEventListener('mouseenter', onEnter)
    floating.addEventListener('mouseleave', onLeave)
    floating.addEventListener('pointerdown', onPress, true)
    return () => {
      floating.removeEventListener('mouseenter', onEnter)
      floating.removeEventListener('mouseleave', onLeave)
      floating.removeEventListener('pointerdown', onPress, true)
    }
  }, [store, floating, layer])
}
