import type { ContainingNode } from '../elements/element-registry.js'
import type { Clock, ClockHandle } from '../platform/clock.js'
import type {
  LayerEnvironment,
  LayerInput,
  LayerPoint,
  PageSnapshot,
} from './environment.js'

/**
 * When a press outside a layer dismisses it:
 * - `pointerdown`: a mouse's or a pen's as it starts;
 * - `click`: a mouse's or a pen's once it clicks;
 * - `sloppy`: a mouse's or a pen's as it starts, and never a click, as
 *   Base UI's combobox takes a mouse's press (its "sloppy" outside press).
 *
 * In `pointerdown` and `click` modes, as Base UI's popover dismisses on its
 * "intentional" click, an outside click no outside press made dismisses
 * too: a virtual
 * one (a script's `click()`, the keyboard's, assistive technology's), or
 * one that follows a press inside the popup released inside (a `<label>`
 * in it clicking a control outside). A press from inside released outside
 * (a drag out) makes no outside click.
 *
 * A touch's, in every mode, once it taps (its compatibility `mousedown`) or
 * moves away: Base UI's "sloppy" press skips a touch's `pointerdown`, so a
 * scroll or a long press starting outside doesn't dismiss at once (Base
 * UI's "intentional" and "sloppy" presses).
 *
 * In every mode, only an event that reaches its target decides, as Base
 * UI's dismissal decides on the target: one a listener on its way stopped
 * (a row's `onClickCapture`) doesn't dismiss. A mouse's or a pen's press
 * whose `pointerdown` was stopped is decided by its `mousedown` instead, as
 * Base UI's "sloppy" press.
 */
export type OutsidePressMode = 'pointerdown' | 'click' | 'sloppy'

/** One press outside the layer, from its `pointerdown` to the next one. */
export interface OutsidePressGesture<E> {
  readonly event: E
  /** A dismissal reported it (its own, or a focus-out it caused). */
  reported: boolean
  /** A part of the layer claimed it (content it portals out). */
  claimed: boolean
  /** It's on a trigger that opens its popup on a click (`clickTrigger`). */
  readonly onClickTrigger: boolean
}

/** What the press tracker needs of its layer. */
export interface PressHost<N extends ContainingNode<N>, E> {
  readonly environment: LayerEnvironment<N, E>
  readonly clock: Clock
  mode(): OutsidePressMode | false
  isOpen(): boolean
  /** Inside the layer's own elements (its popup and its trigger). */
  containsOwn(target: N | null): boolean
  /** Inside its popup, where a press starts "inside". */
  containsPopup(target: N | null): boolean
  /** Inside the layer, or a layer nested in it. */
  contains(target: N | null): boolean
  isExempt(target: N | null): boolean
  /**
   * Whether a press on `target` is decided by its click whatever the mode
   * (a dialog's backdrop part, as Base UI's dialog decides a press on it):
   * its `pointerdown` is the element's own handler's.
   */
  decidedByClick(target: N | null): boolean
  claimed(event: E): boolean
  page(): PageSnapshot<N> | null
  /** Reports an outside press (once per gesture). */
  dismiss(event: E): void
}

// A touch that moves this far is a swipe away: past the first, its end
// dismisses; past the second, it dismisses at once. Base UI's.
const TOUCH_END_DISTANCE = 5
const TOUCH_MOVE_DISTANCE = 10
// A touch held this long (a long press) no longer dismisses as it ends,
// nor on a `mousedown` while it's still held. Base UI's.
const TOUCH_HOLD_MS = 1000

interface TouchState {
  readonly start: LayerPoint
  dismissOnTouchEnd: boolean
  dismissOnMouseDown: boolean
}

/**
 * A layer's outside presses: which press is outside it, and when it
 * dismisses the layer, in either mode. Click mode follows Base UI's
 * `useDismiss`: a click needs a press seen while the layer was open (or
 * none at all: a virtual click), a press that starts inside and ends
 * outside doesn't click outside, and presses on a scrollbar or an element
 * put on the page while the layer was open don't count.
 */
export class OutsidePress<N extends ContainingNode<N>, E> {
  readonly #host: PressHost<N, E>
  #gesture: OutsidePressGesture<E> | null = null
  /** The gesture, while its task runs (a focus-out it causes). */
  #thisTask: OutsidePressGesture<E> | null = null
  #endOfTask: ClockHandle | undefined
  #cancelPending = () => {}
  #pointerDownOutside = false
  /** The outside press's `pointerdown` reached its target. */
  #pressReached = false
  /** What waits on an event's dispatch, dropped when the layer resets. */
  readonly #pending = new Set<() => void>()
  // Click mode
  #pointerType = ''
  #sawPress = false
  /** The last primary press was on the popup (its click may land outside). */
  #pressedPopup = false
  /** The last primary press is decided by its click (`decidedByClick`). */
  #byClick = false
  #startedInside = false
  #startPrevented = false
  #suppressClick = false
  #suppressTimer: ClockHandle | undefined
  #touch: TouchState | null = null
  #touchTimer: ClockHandle | undefined

  constructor(host: PressHost<N, E>) {
    this.#host = host
  }

  /** The outside press of the current task, if any. */
  get thisTask(): OutsidePressGesture<E> | null {
    return this.#thisTask
  }

  /**
   * Whether a pointer pressed outside the layer is still down, whether
   * presses dismiss the layer or not.
   */
  get pointerDownOutside(): boolean {
    return this.#pointerDownOutside
  }

  handle(input: LayerInput<N, E>): void {
    if (input.type === 'pointerdown') {
      this.#pointerDownOutside = !this.#host.contains(input.target)
    } else if (input.type === 'pointerup' || input.type === 'pointercancel') {
      this.#pointerDownOutside = false
    }
    const mode = this.#host.mode()
    if (!mode) return
    switch (input.type) {
      case 'pointerdown':
        this.#pointerDown(input, mode)
        break
      case 'pointerup':
      case 'pointercancel':
        this.#pressEnd(input)
        break
      case 'mousedown':
        // A touch's compatibility event, in either mode
        if (mode === 'click' || this.#pointerType === 'touch') {
          this.#mouseDown(input)
        } else {
          this.#stoppedPressMouseDown(input)
        }
        break
      case 'click':
        // In `pointerdown` mode, only a click no outside press made: a
        // virtual one, or one after a press on the popup. An outside
        // press's click follows the press, which dismissed (or didn't:
        // claimed, canceled). In `sloppy` mode, none
        if (
          mode === 'click' ||
          (mode === 'pointerdown' &&
            (input.virtual || this.#pressedPopup || this.#byClick))
        ) {
          this.#click(input)
        }
        break
      case 'touchstart':
      case 'touchmove':
      case 'touchend':
        this.#touchEvent(input)
        break
    }
  }

  /** Forgets every press: the layer opened or closed. */
  reset(): void {
    for (const cancel of [...this.#pending]) cancel()
    this.#endTask()
    this.#pointerDownOutside = false
    this.#gesture = null
    this.#sawPress = false
    this.#pressedPopup = false
    this.#byClick = false
    this.#startedInside = false
    this.#startPrevented = false
    this.#endSuppression()
    this.#endTouch()
  }

  /** `environment.afterDispatch`, dropped when the layer resets. */
  #afterDispatch(event: E, run: () => void): () => void {
    const drop = () => {
      this.#pending.delete(drop)
      cancel()
    }
    const cancel = this.#host.environment.afterDispatch(event, () => {
      this.#pending.delete(drop)
      run()
    })
    this.#pending.add(drop)
    return drop
  }

  /** `environment.atTarget`, dropped when the layer resets. */
  #atTarget(event: E, run: () => void): () => void {
    let done = false
    const drop = () => {
      done = true
      this.#pending.delete(drop)
      cancel()
    }
    const cancel = this.#host.environment.atTarget(event, () => {
      done = true
      this.#pending.delete(drop)
      run()
    })
    if (!done) this.#pending.add(drop)
    return drop
  }

  /**
   * Runs `run` once `event`'s dispatch is over, if it reached its target:
   * one a listener on its way stopped decides nothing.
   */
  #afterTarget(event: E, run: () => void): () => void {
    let reached = false
    const dropTarget = this.#atTarget(event, () => {
      reached = true
    })
    const dropDispatch = this.#afterDispatch(event, () => {
      dropTarget()
      if (reached) run()
    })
    return () => {
      dropTarget()
      dropDispatch()
    }
  }

  #pointerDown(
    input: Extract<LayerInput<N, E>, { type: 'pointerdown' }>,
    mode: OutsidePressMode,
  ): void {
    const host = this.#host
    const { target, event } = input
    this.#cancelPending()
    this.#clearTouchTimer()
    this.#gesture = null
    // Only a primary press can click
    if (input.button === 0) this.#sawPress = true
    this.#pointerType = input.pointerType
    this.#pressedPopup = input.button === 0 && host.containsPopup(target)
    const byClick = host.decidedByClick(target)
    this.#byClick = input.button === 0 && byClick

    // Only a press on the popup starts inside, as Base UI has it: one from
    // the trigger released outside clicks outside
    if (host.containsPopup(target)) {
      if (input.button === 0 && !this.#startedInside) {
        this.#startedInside = true
        this.#startPrevented = false
        this.#readStartPrevented(event)
      }
      return
    }
    if (host.isExempt(target) || host.contains(target)) return

    // A new press outside: a drag-out's suppressed click is over
    this.#endSuppression()
    const gesture: OutsidePressGesture<E> = {
      event,
      reported: false,
      claimed: false,
      onClickTrigger: input.clickTrigger === true,
    }
    this.#gesture = gesture
    this.#thisTask = gesture
    host.clock.clearTimeout(this.#endOfTask)
    this.#endOfTask = host.clock.setTimeout(() => this.#endTask(), 0)

    // Decide once the press reaches its target, after the layer's parts on
    // the way could claim it
    this.#pressReached = false
    const dropTarget = this.#atTarget(event, () => {
      this.#pressReached = true
    })
    const dropDispatch = this.#afterDispatch(event, () => {
      this.#cancelPending = () => {}
      dropTarget()
      if (this.#gesture !== gesture || !host.isOpen()) return
      if (host.claimed(event)) {
        gesture.claimed = true
        return
      }
      // A touch's waits for its tap or its move away; one its element
      // decides as it goes down, for its click; one stopped on its way, for
      // its `mousedown`
      if (
        mode !== 'click' &&
        input.pointerType !== 'touch' &&
        !byClick &&
        this.#pressReached
      ) {
        this.#report(gesture)
      }
    })
    this.#cancelPending = () => {
      dropTarget()
      dropDispatch()
    }
  }

  /**
   * A mouse's or a pen's `mousedown` in `pointerdown` and `sloppy` modes:
   * the press outside dismisses on it when its `pointerdown` was stopped
   * before its target, as Base UI's "sloppy" press dismisses on either.
   */
  #stoppedPressMouseDown(
    input: Extract<LayerInput<N, E>, { type: 'mousedown' }>,
  ): void {
    const gesture = this.#gesture
    if (!gesture || gesture.reported || this.#pressReached) return
    if (this.#pointerType === 'touch' || this.#byClick) return
    if (this.#host.claimed(gesture.event)) return
    this.#pressOutside(input)
  }

  #readStartPrevented(event: E): void {
    const { environment } = this.#host
    this.#afterDispatch(event, () => {
      if (this.#startedInside && environment.isDefaultPrevented(event)) {
        this.#startPrevented = true
      }
    })
  }

  #pressEnd(
    input: Extract<LayerInput<N, E>, { type: 'pointerup' | 'pointercancel' }>,
  ): void {
    // A cancelled press makes no click
    if (input.type === 'pointercancel') this.#sawPress = false
    if (!this.#startedInside) return
    const prevented = this.#startPrevented
    this.#startedInside = false
    this.#startPrevented = false
    // A touch's click never dismisses: no drag out to keep it from it
    if (this.#pointerType === 'touch') return
    if (input.type === 'pointercancel') {
      if (prevented) this.#suppressFor(0)
      return
    }
    if (this.#host.contains(input.target)) return
    // A prevented press may make no click, or one at once (Firefox): skip
    // the one at once only
    if (prevented) {
      this.#suppressFor(0)
      return
    }
    // A press from inside released outside: its click isn't an outside one
    this.#host.clock.clearTimeout(this.#suppressTimer)
    this.#suppressClick = true
  }

  #mouseDown(input: Extract<LayerInput<N, E>, { type: 'mousedown' }>): void {
    this.#clearTouchTimer()
    const host = this.#host
    if (host.containsPopup(input.target) && this.#startedInside) {
      this.#readStartPrevented(input.event)
    }
    if (host.containsOwn(input.target)) return
    // A tap's compatibility event: the touch dismisses here, unless it's
    // still held, too long. As Base UI's: browsers end the touch before
    // its `mousedown`, so a touch held a second and released dismisses too
    if (this.#pointerType !== 'touch') return
    if (this.#touch && !this.#touch.dismissOnMouseDown) return
    this.#pressOutside(input)
  }

  #click(input: Extract<LayerInput<N, E>, { type: 'click' }>): void {
    this.#clearTouchTimer()
    // A touch dismisses as it taps or moves away, never on its click. A
    // virtual click (the keyboard's, assistive technology's) is no touch's,
    // whatever pressed last
    if (this.#pointerType === 'touch' && !input.virtual) return
    const host = this.#host
    const { target, event } = input
    if (host.isExempt(target) || host.contains(target)) return
    this.#afterTarget(event, () => {
      if (!this.#outsideFacts(input)) return
      // A click no press made while the layer was open finishes the press
      // that opened it (a drag release)
      if (!input.virtual && !this.#sawPress) return
      if (this.#suppressClick) {
        this.#endSuppression()
        return
      }
      this.#reportGesture(event, input.virtual)
    })
  }

  #touchEvent(
    input: Extract<
      LayerInput<N, E>,
      { type: 'touchstart' | 'touchmove' | 'touchend' }
    >,
  ): void {
    if (input.type === 'touchstart') this.#pointerType = 'touch'
    if (this.#host.containsOwn(input.target)) return
    // The touch is followed as its events reach their target, as Base UI's
    const drop = this.#atTarget(input.event, () => this.#touchAtTarget(input))
    this.#afterDispatch(input.event, drop)
  }

  #touchAtTarget(
    input: Extract<
      LayerInput<N, E>,
      { type: 'touchstart' | 'touchmove' | 'touchend' }
    >,
  ): void {
    const host = this.#host
    if (input.type === 'touchstart') {
      if (!input.point) return
      const touch: TouchState = {
        start: input.point,
        dismissOnTouchEnd: false,
        dismissOnMouseDown: true,
      }
      this.#touch = touch
      this.#clearTouchTimer()
      this.#touchTimer = host.clock.setTimeout(() => {
        touch.dismissOnTouchEnd = false
        touch.dismissOnMouseDown = false
      }, TOUCH_HOLD_MS)
      return
    }
    const touch = this.#touch
    if (!touch) return
    if (input.type === 'touchend') {
      if (touch.dismissOnTouchEnd) this.#pressOutside(input, true)
      this.#endTouch()
      return
    }
    if (!input.point) return
    const distance = Math.hypot(
      input.point.x - touch.start.x,
      input.point.y - touch.start.y,
    )
    if (distance > TOUCH_END_DISTANCE) touch.dismissOnTouchEnd = true
    if (distance > TOUCH_MOVE_DISTANCE) {
      this.#pressOutside(input, true)
      this.#endTouch()
    }
  }

  /**
   * A press outside as it goes (Base UI's "sloppy" press): a touch's, or
   * the `mousedown` of a press its `pointerdown` didn't decide. `reached`:
   * its event reached its target already (a touch's, decided there).
   */
  #pressOutside(input: LayerInput<N, E>, reached = false): void {
    if (!('target' in input)) return
    const { target, event } = input
    if (this.#host.isExempt(target) || this.#host.contains(target)) return
    const decide = () => {
      if (this.#outsideFacts(input)) this.#reportGesture(event)
    }
    if (reached) this.#afterDispatch(event, decide)
    else this.#afterTarget(event, decide)
  }

  /**
   * What's true of every press that dismisses in click mode: the layer is
   * still open, no part of it claimed the event, and the press is on an
   * element that was on the page as the layer opened, off its scrollbars.
   */
  #outsideFacts(input: LayerInput<N, E>): boolean {
    const host = this.#host
    if (!host.isOpen() || !('target' in input)) return false
    if (host.claimed(input.event)) return false
    if (host.page()?.isNew(input.target)) return false
    if (input.type.startsWith('touch')) return true
    return !host.environment.isScrollbarPress(input)
  }

  /**
   * Reports `event`, which ends the press's gesture, unless a focus-out the
   * press caused reported it.
   */
  #reportGesture(event: E, virtual = false): void {
    const gesture = virtual ? null : this.#gesture
    this.#report(
      gesture ?? {
        event,
        reported: false,
        claimed: false,
        onClickTrigger: false,
      },
      event,
    )
  }

  #report(gesture: OutsidePressGesture<E>, event = gesture.event): void {
    if (gesture.reported) return
    gesture.reported = true
    this.#host.dismiss(event)
  }

  #suppressFor(ms: number): void {
    const { clock } = this.#host
    this.#suppressClick = true
    clock.clearTimeout(this.#suppressTimer)
    this.#suppressTimer = clock.setTimeout(() => {
      this.#suppressClick = false
    }, ms)
  }

  #endSuppression(): void {
    this.#host.clock.clearTimeout(this.#suppressTimer)
    this.#suppressClick = false
  }

  #endTask(): void {
    this.#host.clock.clearTimeout(this.#endOfTask)
    this.#thisTask = null
  }

  #clearTouchTimer(): void {
    this.#host.clock.clearTimeout(this.#touchTimer)
  }

  #endTouch(): void {
    this.#clearTouchTimer()
    this.#touch = null
  }
}
