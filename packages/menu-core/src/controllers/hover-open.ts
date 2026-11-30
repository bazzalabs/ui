import type { Rect } from '../aim-guard/aim-guard.js'
import { REASONS } from '../events/reasons.js'
import { type Clock, type ClockHandle, realClock } from '../platform/clock.js'
import {
  type PopupSide,
  SafePolygon,
  type SafePolygonInput,
} from './safe-polygon.js'
import type { Point } from './submenu.js'

// ============================================================================
// Base UI's hover open for a popover's trigger (UI-773, decision 7), ported
// as it is: `useHoverReferenceInteraction` on the trigger, with Popover's
// options (`mouseOnly`, `move: false`, `restMs: delay`, `delay: { close:
// closeDelay }`, `handleClose: safePolygon()`), `useHoverFloatingInteraction`
// on the popup, and the popover store's patient click (`stickIfOpen`). Its
// timers run on a clock; the binding sends it the DOM's events and answers
// its questions about the page.
// ============================================================================

/**
 * A click this long after a hover opened the popup closes it; one sooner
 * keeps it open (Base UI's `PATIENT_CLICK_THRESHOLD`).
 */
export const PATIENT_CLICK_MS = 500

/** Base UI's popover trigger's `delay` while none is given. */
export const HOVER_OPEN_DELAY = 300

/** One trigger's settings (`setTrigger`): each trigger has its own. */
export interface HoverOpenSettings {
  /**
   * How long the pointer rests on the trigger before it opens (Base UI's
   * popover passes its `delay` as `restMs`); 0 opens it as the pointer
   * enters.
   */
  readonly delay: number
  /**
   * How long after the pointer leaves before it closes: leaving this
   * trigger, or the popup while it's open from this trigger.
   */
  readonly closeDelay: number
  /** Whether the trigger opens on hover now (Base UI's `enabled`). */
  readonly enabled: boolean
  /**
   * Whether the popup's own side (its enter, leave and presses) is on
   * while it's open from this trigger: the trigger opens on hover and
   * isn't disabled, as Base UI's popup reads its active trigger's.
   */
  readonly popup: boolean
}

/** A trigger the controller hasn't been told of: no hover open. */
const NO_HOVER: HoverOpenSettings = {
  delay: HOVER_OPEN_DELAY,
  closeDelay: 0,
  enabled: false,
  popup: false,
}

export interface HoverOpenOptions<T> {
  /**
   * Asks the popup's root to open or close it (`trigger-hover`), from
   * `trigger` for an open. The root reports what it did with `open.change`
   * (every change, its own too), which is all the controller reads of it,
   * as Base UI's hover reads its root's open changes: nothing to return.
   */
  readonly onOpenChange: (open: boolean, event: unknown, trigger?: T) => void
  /** Whether the popup is open now. */
  readonly isOpen: () => boolean
  /** Whether its close is running its exit (`transitionStatus` `ending`). */
  readonly isClosing: () => boolean
  /** The trigger the popup is open from (or exiting from), if any. */
  readonly activeTrigger: () => T | null
  /** The side the popup is placed on now; `null` while it isn't placed. */
  readonly side: () => PopupSide | null
  /** The active trigger's rect and the popup's; `null` when one is gone. */
  readonly rects: () => { trigger: Rect; popup: Rect } | null
  /** Whether a popup nested in this one is open. */
  readonly hasOpenChild: () => boolean
  /**
   * Calls `onMove` with each pointer move on the trigger's page (Base UI's
   * document `mousemove` listener), until the returned stop.
   */
  readonly listen: (onMove: (input: SafePolygonInput) => void) => () => void
  readonly clock?: Clock
}

/** What the pointer did, with what the binding read of the page. */
export type HoverOpenEvent<T> =
  /** A pointer entered or pressed the trigger: its type (`pointerType`). */
  | { readonly type: 'trigger.pointer'; readonly pointerType: string }
  /** The mouse entered the trigger (its `mouseenter`). */
  | {
      readonly type: 'trigger.enter'
      readonly trigger: T
      readonly event: unknown
    }
  /**
   * The mouse moved over the trigger (its `mousemove`), by `movement`
   * (`movementX² + movementY²`).
   */
  | {
      readonly type: 'trigger.move'
      readonly trigger: T
      readonly event: unknown
      readonly movement: number
    }
  /**
   * The mouse left the trigger at `point` (its `mouseleave`): into another
   * of the popup's triggers (`intoTrigger`), or into the popup.
   */
  | {
      readonly type: 'trigger.leave'
      readonly trigger: T
      readonly event: unknown
      readonly point: Point
      readonly intoTrigger: boolean
      readonly intoPopup: boolean
    }
  /** The mouse entered the popup. */
  | { readonly type: 'popup.enter' }
  /**
   * The mouse left the popup at `point`: into a trigger, or into a popup
   * nested in it (`intoChild`).
   */
  | {
      readonly type: 'popup.leave'
      readonly event: unknown
      readonly point: Point
      readonly intoTrigger: boolean
      readonly intoChild: boolean
    }
  /**
   * A press in the popup, on an interactive element that opens a popup of
   * its own (`aria-haspopup`), or not.
   */
  | { readonly type: 'popup.press'; readonly opensPopup: boolean }
  /**
   * The root changed its open state, as asked (`wasOpen`: before it), with
   * the event that asked (its `type`).
   */
  | {
      readonly type: 'open.change'
      readonly open: boolean
      readonly wasOpen: boolean
      readonly reason: string
      readonly eventType: string | undefined
    }
  /** The popup's close completed: it's unmounted. */
  | { readonly type: 'exit.complete' }

/** Mouse-like, as Base UI's `isMouseLikePointerType` (unknown included). */
function isMouseLike(pointerType: string | undefined): boolean {
  return (
    pointerType === 'mouse' ||
    pointerType === 'pen' ||
    pointerType === '' ||
    pointerType === undefined
  )
}

/** An event that opens as a click does, for the patient click's rule. */
function isClickLikeEventType(type: string | undefined): boolean {
  return (
    type === 'click' ||
    type === 'mousedown' ||
    type === 'keydown' ||
    type === 'keyup'
  )
}

/**
 * The hover open of one popover root's triggers, and its close as the
 * pointer leaves trigger and popup, as Base UI's popover has them:
 * - **Open:** the mouse resting on a trigger for `delay` (moving it under
 *   √2 px doesn't restart the wait) opens the popup, or entering it with no
 *   delay; entering another trigger of the open popup, or its own during a
 *   hover's close, opens it at once. A touch or a pen that isn't mouse-like
 *   doesn't.
 * - **Close:** leaving the trigger starts a safe polygon (`SafePolygon`)
 *   toward the popup; leaving it, or the popup, closes after `closeDelay`.
 *   Entering the popup cancels a pending close. A popup a click opened, or
 *   one pressed on an element inside that opens a popup, doesn't close on
 *   leaving.
 * - **Patient click:** for `PATIENT_CLICK_MS` after a hover opens it, a
 *   click on the trigger keeps it open (`sticks()`).
 */
export class HoverOpenController<T> {
  readonly #options: HoverOpenOptions<T>
  readonly #clock: Clock
  readonly #triggers = new Map<T, HoverOpenSettings>()
  /** Base UI's `stickIfOpen` (`sticks()`). */
  #stickIfOpen = true

  #pointerType: string | undefined = undefined
  #interactedInside = false
  #polygon: SafePolygon | null = null
  /** The trigger the safe polygon started from. */
  #polygonTrigger: T | null = null
  #stopListening: (() => void) | null = null
  #blockMouseMove = true
  #restPending = false
  #openChangeTimeout: ClockHandle | null = null
  #restTimeout: ClockHandle | null = null
  #stickTimeout: ClockHandle | null = null
  #hoverCloseActive = false
  #openEventType: string | undefined = undefined

  constructor(options: HoverOpenOptions<T>) {
    this.#options = options
    this.#clock = options.clock ?? realClock
  }

  /** Sets a trigger's own settings, as it renders them. */
  setTrigger(trigger: T, settings: HoverOpenSettings): void {
    this.#triggers.set(trigger, settings)
  }

  /**
   * Forgets a trigger that's gone: its safe polygon goes with it, as Base
   * UI's trigger removes its handler as it unmounts.
   */
  removeTrigger(trigger: T): void {
    this.#triggers.delete(trigger)
    if (this.#polygonTrigger === trigger) this.#stopPolygon()
  }

  #settingsOf(trigger: T | null): HoverOpenSettings {
    return (trigger !== null && this.#triggers.get(trigger)) || NO_HOVER
  }

  /** The popup's settings: the trigger's it's open from. */
  #popupSettings(): HoverOpenSettings {
    return this.#settingsOf(this.#options.activeTrigger())
  }

  dispose(): void {
    this.#clearOpenChange()
    this.#clearRest()
    this.#clearStick()
    this.#stopPolygon()
  }

  /**
   * Whether a click on the trigger now keeps the popup open: open from a
   * hover's event (not a click's), within the patient click's time, as Base
   * UI's `useClick` with `stickIfOpen` has it.
   */
  sticks(): boolean {
    return (
      this.#stickIfOpen &&
      this.#openEventType !== undefined &&
      !isClickLikeEventType(this.#openEventType)
    )
  }

  send(event: HoverOpenEvent<T>): void {
    switch (event.type) {
      case 'trigger.pointer':
        this.#pointerType = event.pointerType
        return
      case 'trigger.enter':
        this.#triggerEnter(event.trigger, event.event)
        return
      case 'trigger.move':
        this.#triggerMove(event.trigger, event.event, event.movement)
        return
      case 'trigger.leave':
        this.#triggerLeave(event)
        return
      case 'popup.enter':
        if (this.#popupSettings().popup) this.#clearOpenChange()
        return
      case 'popup.leave':
        if (this.#popupSettings().popup) this.#popupLeave(event)
        return
      case 'popup.press':
        if (this.#popupSettings().popup) {
          this.#interactedInside = event.opensPopup
        }
        return
      case 'open.change':
        this.#openChange(event)
        return
      case 'exit.complete':
        this.#stickIfOpen = true
        return
    }
  }

  // Base UI's `isClickLikeOpenEvent`
  #isClickLikeOpen(): boolean {
    return (
      this.#interactedInside ||
      this.#openEventType === 'click' ||
      this.#openEventType === 'mousedown'
    )
  }

  // Base UI's `isHoverOpenEvent`
  #isHoverOpen(): boolean {
    const type = this.#openEventType
    return !!type?.includes('mouse') && type !== 'mousedown'
  }

  #isOverInactive(trigger: T): boolean {
    const active = this.#options.activeTrigger()
    return active === null || active !== trigger
  }

  #triggerEnter(trigger: T, event: unknown): void {
    this.#clearOpenChange()
    this.#blockMouseMove = false
    if (!isMouseLike(this.#pointerType)) return
    const isOverInactive = this.#isOverInactive(trigger)
    const isOpen = this.#options.isOpen()
    const isHoverCloseTransition =
      !isOpen && this.#options.isClosing() && this.#hoverCloseActive
    const isReentering =
      !isOverInactive &&
      this.#options.activeTrigger() !== null &&
      isHoverCloseTransition
    const shouldOpenImmediately =
      (isOverInactive && (isOpen || isHoverCloseTransition)) || isReentering
    if (shouldOpenImmediately) {
      this.#options.onOpenChange(true, event, trigger)
      return
    }
    // Only a rest delay: the moves over it open it
    if (this.#settingsOf(trigger).delay > 0) return
    if (!isOpen || isOverInactive) {
      this.#options.onOpenChange(true, event, trigger)
    }
  }

  #triggerMove(trigger: T, event: unknown, movement: number): void {
    if (!isMouseLike(this.#pointerType)) return
    const isOverInactive = this.#isOverInactive(trigger)
    const currentOpen = this.#options.isOpen()
    const restMs = this.#settingsOf(trigger).delay
    if ((currentOpen && !isOverInactive) || restMs === 0) return
    if (!isOverInactive && this.#restPending && movement < 2) return
    this.#clearRest()
    const rest = () => {
      this.#restPending = false
      // A click's open while the rest was pending stands
      if (this.#isClickLikeOpen()) return
      if (
        !this.#blockMouseMove &&
        (!this.#options.isOpen() || isOverInactive)
      ) {
        this.#options.onOpenChange(true, event, trigger)
      }
    }
    if (isOverInactive && currentOpen) {
      rest()
      return
    }
    this.#restPending = true
    this.#restTimeout = this.#clock.setTimeout(() => {
      this.#restTimeout = null
      rest()
    }, restMs)
  }

  #triggerLeave(
    event: Extract<HoverOpenEvent<T>, { type: 'trigger.leave' }>,
  ): void {
    if (this.#isClickLikeOpen()) return
    this.#stopPolygon()
    this.#clearRest()
    this.#restPending = false
    if (event.intoTrigger) return
    if (!this.#options.isOpen()) this.#clearOpenChange()
    const { trigger } = event
    const polygon = new SafePolygon({
      origin: event.point,
      side: this.#options.side(),
      rects: this.#options.rects,
      hasOpenChild: this.#options.hasOpenChild,
      clock: this.#clock,
      onClose: () => {
        this.#stopPolygon()
        const settings = this.#settingsOf(trigger)
        if (
          settings.enabled &&
          !this.#isClickLikeOpen() &&
          trigger === this.#options.activeTrigger()
        ) {
          this.#closeWithDelay(event.event, settings.closeDelay)
        }
      },
    })
    this.#polygon = polygon
    this.#polygonTrigger = trigger
    this.#stopListening = this.#options.listen((input) => polygon.handle(input))
    polygon.handle({
      type: 'leave',
      point: event.point,
      // Its target, the trigger it left: the active one's, or nothing's
      over: event.trigger === this.#options.activeTrigger() ? 'trigger' : null,
      intoPopup: event.intoPopup,
    })
  }

  #popupLeave(event: Extract<HoverOpenEvent<T>, { type: 'popup.leave' }>) {
    if (event.intoTrigger || event.intoChild) return
    // The safe polygon decides, while it follows the pointer
    if (this.#polygon) {
      this.#polygon.handle({ type: 'leave', point: event.point, over: 'popup' })
      return
    }
    if (this.#isHoverOpen() && !this.#isClickLikeOpen()) {
      this.#closeWithDelay(event.event, this.#popupSettings().closeDelay)
    }
  }

  #closeWithDelay(event: unknown, delay: number): void {
    // A pointer that isn't mouse-like closes at once
    const closeDelay = isMouseLike(this.#pointerType) ? delay : 0
    this.#clearOpenChange()
    if (closeDelay) {
      this.#openChangeTimeout = this.#clock.setTimeout(() => {
        this.#openChangeTimeout = null
        this.#options.onOpenChange(false, event)
      }, closeDelay)
    } else {
      this.#options.onOpenChange(false, event)
    }
  }

  #openChange(event: Extract<HoverOpenEvent<T>, { type: 'open.change' }>) {
    const { open, wasOpen, reason, eventType } = event
    // Base UI's `syncOpenEvent`: a pending hover's open doesn't overwrite a
    // click's, a click's upgrades a hover's
    if (!open || !wasOpen || isClickLikeEventType(eventType)) {
      this.#openEventType = open ? eventType : undefined
    }
    if (reason === REASONS.triggerHover) {
      this.#clearStick()
      this.#stickIfOpen = true
      this.#stickTimeout = this.#clock.setTimeout(() => {
        this.#stickTimeout = null
        this.#stickIfOpen = false
      }, PATIENT_CLICK_MS)
    }
    if (open) {
      this.#hoverCloseActive = false
      return
    }
    this.#hoverCloseActive = reason === REASONS.triggerHover
    this.#stopPolygon()
    this.#clearOpenChange()
    this.#clearRest()
    this.#clearStick()
    this.#blockMouseMove = true
    this.#restPending = false
    this.#pointerType = undefined
    this.#interactedInside = false
  }

  #stopPolygon(): void {
    this.#polygon?.dispose()
    this.#polygon = null
    this.#polygonTrigger = null
    this.#stopListening?.()
    this.#stopListening = null
  }

  #clearOpenChange(): void {
    if (this.#openChangeTimeout !== null) {
      this.#clock.clearTimeout(this.#openChangeTimeout)
    }
    this.#openChangeTimeout = null
  }

  #clearRest(): void {
    if (this.#restTimeout !== null) this.#clock.clearTimeout(this.#restTimeout)
    this.#restTimeout = null
  }

  #clearStick(): void {
    if (this.#stickTimeout !== null)
      this.#clock.clearTimeout(this.#stickTimeout)
    this.#stickTimeout = null
  }
}
