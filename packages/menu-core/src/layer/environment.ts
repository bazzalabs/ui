import type { ContainingNode } from '../elements/element-registry.js'

/** A point in viewport coordinates, as a touch reports it. */
export interface LayerPoint {
  readonly x: number
  readonly y: number
}

/**
 * The events a layer reads, as its environment reports them: `target` is
 * the node the event is dispatched to, and `event` the event itself, which
 * the layer only hands back (to the environment, and in a dismissal).
 */
export type LayerInput<N, E> =
  | {
      readonly type: 'pointerdown'
      readonly target: N | null
      readonly event: E
      /** `mouse`, `touch` or `pen` (empty when the platform doesn't say). */
      readonly pointerType: string
      readonly button: number
    }
  | {
      /** A press ending: released, or cancelled (no click follows). */
      readonly type: 'pointerup' | 'pointercancel'
      readonly target: N | null
      readonly event: E
    }
  | {
      /** The compatibility `mousedown` a press fires (after a tap, too). */
      readonly type: 'mousedown'
      readonly target: N | null
      readonly event: E
    }
  | {
      readonly type: 'click'
      readonly target: N | null
      readonly event: E
      /**
       * A click no press made: the keyboard's, assistive technology's, or
       * `element.click()`.
       */
      readonly virtual: boolean
    }
  | {
      readonly type: 'touchstart' | 'touchmove' | 'touchend'
      readonly target: N | null
      readonly event: E
      /** The first touch's position (none on `touchend`). */
      readonly point: LayerPoint | null
    }
  | {
      readonly type: 'keydown'
      readonly key: string
      readonly event: E
      /** Text composition (an IME) is in progress: its Escape is its own. */
      readonly composing: boolean
      /**
       * Something inside the layer already took the key: an overlay opened
       * from it (a consumer's popover) closed on it, and prevented its
       * default action, as Base UI's popups do.
       */
      readonly handled: boolean
    }
  | {
      /** Focus leaving `target` for `relatedTarget` (none: for nowhere). */
      readonly type: 'focusout'
      readonly target: N | null
      readonly relatedTarget: N | null
      readonly event: E
    }

/** What a layer remembers of the page as it opens. */
export interface PageSnapshot<N> {
  /**
   * Whether `target` was put on the page after the snapshot: an element a
   * third party injected (a toast, an extension's widget) while the layer
   * was open.
   */
  isNew(target: N | null): boolean
  /** Forgets the snapshot. */
  release(): void
}

/**
 * The page a layer runs on: how it listens, and the facts about events it
 * can't read itself. A port, so the layer's decisions run on a fake page in
 * tests; the DOM's is `domLayerEnvironment`.
 */
export interface LayerEnvironment<N extends ContainingNode<N>, E> {
  /**
   * What the layers that share a stack share: one per document, so
   * `Escape` reaches the topmost layer of the page.
   */
  readonly scope: object
  /**
   * Reports the page's events to `listener` until the returned function is
   * called: presses in the capture phase, before a listener on the way can
   * stop them, keys and focus moves as they reach the document.
   */
  listen(listener: (input: LayerInput<N, E>) => void): () => void
  /**
   * Runs `run` once `event` reaches its target, after the listeners on the
   * way (which may claim it, or prevent its default action), or once its
   * dispatch ends when one of them stopped it. Returns a function that
   * cancels it.
   */
  afterDispatch(event: E, run: () => void): () => void
  /** Whether a listener prevented `event`'s default action. */
  isDefaultPrevented(event: E): boolean
  /** Prevents `event`'s default action. */
  preventDefault(event: E): void
  /**
   * Stops `event` on its way, so what listens further up (an overlay the
   * layer is in, or the document) doesn't hear it.
   */
  stopPropagation(event: E): void
  /**
   * Whether a press landed on a scrollbar of the element it targets (the
   * page's included), which presses the scrollbar, not the element.
   */
  isScrollbarPress(input: LayerInput<N, E>): boolean
  /** Remembers what's on the page now (see `PageSnapshot`). */
  snapshotPage(): PageSnapshot<N>
}
