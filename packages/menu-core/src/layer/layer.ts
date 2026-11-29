import type { OpenRequestResult } from '../controllers/open-change.js'
import type { ContainingNode } from '../elements/element-registry.js'
import { REASONS } from '../events/reasons.js'
import { type Clock, realClock } from '../platform/clock.js'
import type {
  LayerEnvironment,
  LayerInput,
  PageSnapshot,
} from './environment.js'
import { OutsidePress, type OutsidePressMode } from './outside-press.js'
import { type LayerStack, layerStackOf, type StackedLayer } from './stack.js'

/** Why a layer asks to be dismissed. */
export type LayerDismissReason =
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.focusOut

/** A dismissal a layer asks for: its reason, and the event behind it. */
export interface LayerDismissal<E> {
  readonly reason: LayerDismissReason
  readonly event: E
  /**
   * For a focus-out: the press outside the layer, in the same task, that
   * moved focus, when no dismissal reported the press yet (it's this one's
   * to report, as the press).
   */
  readonly outsidePress?: E
}

/** What a layer dismisses on; `configure` changes it. */
export interface LayerSettings<E> {
  /**
   * When a press outside dismisses the layer, or `false` when none does.
   * @default 'pointerdown'
   */
  readonly outsidePress: OutsidePressMode | false
  /** Whether `Escape` dismisses it, while it's the topmost layer. @default true */
  readonly escapeKey: boolean
  /** Whether focus moving outside dismisses it. @default true */
  readonly focusOut: boolean
  /**
   * Asks for the dismissal (the menu's open gate), and returns what became
   * of it. Nothing closes the layer but `close()`.
   */
  readonly onDismiss: (dismissal: LayerDismissal<E>) => OpenRequestResult
}

export interface LayerOptions<N extends ContainingNode<N>, E>
  extends Partial<Omit<LayerSettings<E>, 'onDismiss'>> {
  /**
   * The page the layer runs on, read each time it opens: its popup's
   * document then, which may not exist as the layer is made (rendering on
   * a server).
   */
  readonly environment: () => LayerEnvironment<N, E>
  /** @default realClock */
  readonly clock?: Clock
  /**
   * Whether `target` is inside the layer's own elements (its popup and
   * trigger, as its menu tree registered them). The layers nested in it
   * are inside it too.
   */
  readonly contains: (target: N | null) => boolean
  /**
   * The layer's popup element: a press there starts inside it, and focus
   * moving to an element that holds it doesn't leave it.
   */
  readonly getPopup: () => N | null
  /** Elements outside the layer that don't dismiss it. */
  readonly isExempt?: (target: N | null) => boolean
  /**
   * Whether a part of the layer claimed `event`, as the UI framework
   * dispatched it through the part (content the layer portals out).
   */
  readonly claimed?: (event: E) => boolean
  /**
   * The layer it opens from. Left out, the layer nests in the innermost
   * open layer holding its trigger (`getTrigger`), if any.
   */
  readonly parent?: LayerController<N, E> | null
  readonly getTrigger?: () => N | null
  readonly onDismiss: LayerSettings<E>['onDismiss']
}

export interface LayerSnapshot {
  readonly open: boolean
  /** The last layer of its page to open, of those open: `Escape` is its. */
  readonly topmost: boolean
}

/**
 * A popup's layer (design §6.1): what dismisses it while it's open (a press
 * outside, `Escape` while it's the topmost layer of the page, focus moving
 * outside), each reported as a dismissal with its reason, for the menu's
 * gate to decide. It knows its page through a `LayerEnvironment`.
 */
export interface LayerController<N extends ContainingNode<N>, E> {
  /** The popup opened: the layer joins its page's stack, and listens. */
  open(): void
  /** The popup closed: the layer leaves the stack, and stops listening. */
  close(): void
  configure(settings: Partial<LayerSettings<E>>): void
  /**
   * Reads an event the environment doesn't report itself. A popup's own
   * key handler feeds it its keys before they reach the document: an
   * `Escape` the layer dismisses for stops there, so an overlay the layer
   * is in (a dialog) doesn't hear it too; the environment's report of the
   * same key later is ignored. Returns whether the layer asked to be
   * dismissed for it.
   */
  handle(input: LayerInput<N, E>): boolean
  /** Whether `target` is inside the layer, or a layer nested in it. */
  contains(target: N | null): boolean
  /** The layer it opened from, while it's open. */
  readonly parent: LayerController<N, E> | null
  getSnapshot(): LayerSnapshot
  /** Told once per change of the snapshot. */
  subscribe(listener: () => void): () => void
  dispose(): void
}

export function createLayer<N extends ContainingNode<N>, E>(
  options: LayerOptions<N, E>,
): LayerController<N, E> {
  return new Layer(options)
}

const CLOSED: LayerSnapshot = { open: false, topmost: false }

class Layer<N extends ContainingNode<N>, E>
  implements LayerController<N, E>, StackedLayer<N>
{
  readonly #options: LayerOptions<N, E>
  // The page it opened on, and its stack (until it opens again)
  #environment: LayerEnvironment<N, E> | null = null
  #stack: LayerStack<N> | null = null
  readonly #clock: Clock
  readonly #press: OutsidePress<N, E>
  readonly #listeners = new Set<() => void>()
  #settings: LayerSettings<E>
  #snapshot = CLOSED
  #parent: Layer<N, E> | null = null
  #page: PageSnapshot<N> | null = null
  #stopListening = () => {}
  #pendingFocusOut = new Set<() => void>()
  /** The focus moves read, once each (the page and an element report them). */
  #focusMoves = new WeakSet<object>()

  constructor(options: LayerOptions<N, E>) {
    this.#options = options
    this.#clock = options.clock ?? realClock
    this.#settings = {
      outsidePress: options.outsidePress ?? 'pointerdown',
      escapeKey: options.escapeKey ?? true,
      focusOut: options.focusOut ?? true,
      onDismiss: options.onDismiss,
    }
    const layer = this
    this.#press = new OutsidePress<N, E>({
      // Read only while open
      get environment() {
        const environment = layer.#environment
        if (!environment) throw new Error('The layer has never opened')
        return environment
      },
      clock: this.#clock,
      mode: () => this.#settings.outsidePress,
      isOpen: () => this.#snapshot.open,
      containsOwn: (target) => this.containsOwn(target),
      containsPopup: (target) =>
        this.#options.getPopup()?.contains(target) ?? false,
      contains: (target) => this.contains(target),
      isExempt: (target) => this.#isExempt(target),
      claimed: (event) => this.#options.claimed?.(event) ?? false,
      page: () => this.#page,
      dismiss: (event) => {
        this.#dismiss({ reason: REASONS.outsidePress, event })
      },
    })
  }

  get parent(): Layer<N, E> | null {
    return this.#parent
  }

  open(): void {
    if (this.#snapshot.open) return
    const environment = this.#options.environment()
    const stack = layerStackOf<N>(environment.scope)
    this.#environment = environment
    this.#stack = stack
    const { parent, getTrigger } = this.#options
    this.#parent =
      parent !== undefined
        ? (parent as Layer<N, E> | null)
        : (stack.holding(getTrigger?.() ?? null) as Layer<N, E> | null)
    this.#page = environment.snapshotPage()
    this.#press.reset()
    this.#snapshot = { open: true, topmost: false }
    stack.push(this)
    this.#stopListening = environment.listen((input) => {
      this.handle(input)
    })
  }

  close(): void {
    if (!this.#snapshot.open) return
    this.#stopListening()
    this.#stopListening = () => {}
    this.#press.reset()
    for (const cancel of this.#pendingFocusOut) cancel()
    this.#pendingFocusOut.clear()
    this.#page?.release()
    this.#page = null
    this.#snapshot = { open: false, topmost: false }
    this.#stack?.remove(this)
    this.#parent = null
    this.#emit()
  }

  configure(settings: Partial<LayerSettings<E>>): void {
    this.#settings = { ...this.#settings, ...settings }
  }

  handle(input: LayerInput<N, E>): boolean {
    if (!this.#snapshot.open) return false
    switch (input.type) {
      case 'keydown':
        return this.#keyDown(input)
      case 'focusout':
        this.#focusOut(input)
        return false
      default:
        this.#press.handle(input)
        return false
    }
  }

  containsOwn(target: N | null): boolean {
    return target !== null && this.#options.contains(target)
  }

  contains(target: N | null): boolean {
    return this.#snapshot.open && this.#stack
      ? this.#stack.contains(this, target)
      : this.containsOwn(target)
  }

  restack(): void {
    const topmost = this.#stack?.topmost() === this
    if (topmost === this.#snapshot.topmost) return
    this.#snapshot = { open: this.#snapshot.open, topmost }
    this.#emit()
  }

  getSnapshot(): LayerSnapshot {
    return this.#snapshot
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  dispose(): void {
    this.close()
    this.#press.reset()
    this.#listeners.clear()
  }

  #keyDown(input: Extract<LayerInput<N, E>, { type: 'keydown' }>): boolean {
    if (input.key !== 'Escape') return false
    // An IME's Escape ends its composition; an overlay inside the layer
    // closed on it already
    if (input.composing || input.handled) return false
    const stack = this.#stack
    const environment = this.#environment
    if (!stack || !environment) return false
    const topmost = stack.topmost()
    if (topmost !== this) {
      // Fed to this layer while one nested in it is on top (focus on a
      // submenu's trigger, in this popup): the key is the nested one's,
      // which stops it before the document, whether this one takes
      // Escape or not
      return topmost !== null && stack.nests(topmost, this)
        ? (topmost as Layer<N, E>).handle(input)
        : false
    }
    if (!this.#settings.escapeKey) return false
    if (!stack.consume(input.event)) return false
    const result = this.#dismiss({
      reason: REASONS.escapeKey,
      event: input.event,
    })
    // As Base UI's popups do with a key they close on: what's further up
    // (a dialog the menu is in) keeps it
    if (result !== 'canceled' && result !== 'refused') {
      environment.preventDefault(input.event)
      environment.stopPropagation(input.event)
    }
    return true
  }

  #focusOut(input: Extract<LayerInput<N, E>, { type: 'focusout' }>): void {
    // Focus leaving the layer, or a layer nested in it (portaled out of it)
    if (!this.#settings.focusOut || !this.contains(input.target)) return
    const { event: move } = input
    if (typeof move === 'object' && move !== null) {
      if (this.#focusMoves.has(move)) return
      this.#focusMoves.add(move)
    }
    // Focus leaving the popup (or a layer nested in it) leaves it only
    // under a pointer pressed outside: a script's or the keyboard's move
    // doesn't dismiss, as Base UI's portaled popups have it (Tab out of
    // the popup is its focus guards'). From its trigger, any move does.
    const popup = this.#options.getPopup()
    const fromPopup =
      !this.containsOwn(input.target) || !!popup?.contains(input.target)
    if (fromPopup && !this.#press.pointerDownOutside) return
    const { relatedTarget, event } = input
    const environment = this.#environment
    if (!environment) return
    // Decided once the move is over: what took focus may claim it first
    const cancel = environment.afterDispatch(event, () => {
      this.#pendingFocusOut.delete(cancel)
      if (!this.#snapshot.open || !this.#settings.focusOut) return
      // Focus going nowhere (a press on nothing focusable) stays a press's
      // to dismiss
      if (relatedTarget === null || this.contains(relatedTarget)) return
      // An element holding the popup is related to it, as Base UI has it
      if (popup && relatedTarget.contains(popup)) return
      if (this.#isExempt(relatedTarget)) return
      const press = this.#press.thisTask
      // Content the layer portals out, which its press claimed (an ancestor
      // may have stopped the press before its decision)
      if (press && (press.claimed || this.#options.claimed?.(press.event))) {
        return
      }
      if (press && !press.reported) {
        press.reported = true
        this.#dismiss({
          reason: REASONS.focusOut,
          event,
          outsidePress: press.event,
        })
        return
      }
      this.#dismiss({ reason: REASONS.focusOut, event })
    })
    this.#pendingFocusOut.add(cancel)
  }

  #isExempt(target: N | null): boolean {
    return target !== null && (this.#options.isExempt?.(target) ?? false)
  }

  #dismiss(dismissal: LayerDismissal<E>): OpenRequestResult {
    return this.#settings.onDismiss(dismissal)
  }

  #emit(): void {
    for (const listener of [...this.#listeners]) listener()
  }
}
