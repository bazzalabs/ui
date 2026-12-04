import type { ContainingNode } from '../elements/element-registry.js'
import type { LayerCloseType } from './focus.js'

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
      /**
       * Whether it's on a trigger that opens its popup on a click (Base UI's
       * `data-base-ui-click-trigger`): a dialog leaves the focus-out it
       * causes to the outside press its click makes, as Base UI's focus
       * manager does.
       */
      readonly clickTrigger?: boolean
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
      /**
       * A handler on the popup before the layer's skipped Base UI's
       * (`preventBaseUIHandler()`) without stopping the key: the layer
       * closes on it, and leaves it to go on up, as Base UI's popup's
       * dismissal does (a dialog the menu is in closes on it too).
       */
      readonly propagates?: boolean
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
  /**
   * Runs `run` as `event` reaches its target, after the listeners on its
   * way there, as Base UI's dismissal listens on the target: never when one
   * of them stopped it. Returns a function that cancels it.
   */
  atTarget(event: E, run: () => void): () => void
  /**
   * A press outside dismissed a layer (the dismissal went through): when
   * it's a person's press going down with the button that clicks, the page
   * follows it, calling `end` once it's over (its click, its release with
   * none, a cancel, a safety timeout), and returns a function that stops
   * following it; else `null`. Meanwhile the layer's cover keeps taking
   * the press (`holdsPress`), so its release and click land on it as its
   * `pointerdown` did, not on what's under it (UI-803).
   */
  holdPress(event: E, end: () => void): (() => void) | null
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
   * Listens for keys as they reach the document, from now until the
   * returned function stops it, as Base UI's dismissal listens there from
   * its popup's open: after what listens on the way, and after the
   * document's listeners from before (a dialog the layer is in).
   */
  listenAtDocument(listener: (event: E) => void): () => void
  /**
   * Whether a press landed on a scrollbar of the element it targets (the
   * page's included), which presses the scrollbar, not the element.
   */
  isScrollbarPress(input: LayerInput<N, E>): boolean
  /** Remembers what's on the page now (see `PageSnapshot`). */
  snapshotPage(): PageSnapshot<N>
  /** The element that has focus (inside a shadow root too), if any. */
  activeElement(): N | null
  /**
   * Focuses `node`, without scrolling it into view with `preventScroll`,
   * and with its focus ring with `focusVisible` (a keyboard's return).
   */
  focus(
    node: N,
    options: { preventScroll: boolean; focusVisible?: boolean },
  ): void
  /**
   * The first tabbable element inside `container`, or `container` itself
   * first with `self`.
   */
  firstTabbable(container: N, options?: { self?: boolean }): N | null
  /** The tabbable elements inside `container`, in Tab order. */
  tabbables(container: N): N[]
  /**
   * The first tabbable element after `node` on the page (`direction` 1) or
   * before it (-1), passing over those `skip` takes (a popup's own content)
   * and those inside `node`. With `wrap`, round from the page's other end
   * when none is there, as Tab goes.
   */
  tabbableAround(
    node: N,
    direction: 1 | -1,
    skip: (node: N) => boolean,
    options?: { wrap?: boolean },
  ): N | null
  /** Takes focus off the element that has it, to the page itself. */
  blur(): void
  /**
   * `node`'s width and the page's (its viewport's, without a scrollbar),
   * or `null` when they can't be read.
   */
  widthOnPage(node: N | null): { popup: number; page: number } | null
  /**
   * Where the marks outside a popup start (`markOutside`): the body of the
   * document `node` is in (an iframe's, for a popup portaled into one).
   */
  markRoot(node: N): N | null
  /** `node`'s child elements, in order, without its `<script>` elements. */
  childElements(node: N): N[]
  /** The node `node` sits in (a shadow root, for its top elements), if any. */
  parentOf(node: N): N | null
  /** The host of the shadow root `node` is in, if it's in one. */
  shadowHost(node: N): N | null
  /**
   * The portal containers nested in the one holding `node` (Base UI's
   * `[data-base-ui-portal]`, and the layer's own): the popups portaled
   * inside its popup's, open or not, which its marks leave alone.
   */
  nestedPortals(node: N): N[]
  /**
   * The elements under `root` with an attribute `name` (`aria-live`: the
   * live regions `aria-hidden` leaves alone), as a selector finds them.
   */
  withAttribute(root: N, name: string): N[]
  /** `node`'s attribute `name`, or `null` when it has none. */
  getAttribute(node: N, name: string): string | null
  /** Sets `node`'s attribute `name` to `value`, or removes it (`null`). */
  setAttribute(node: N, name: string, value: string | null): void
  /** Whether `node` is still on the page, and isn't the page itself (its body). */
  isOnPage(node: N | null): boolean
  /**
   * Whether `focus()` takes `preventScroll` (focus returned after an outside
   * press would scroll the page where it doesn't).
   */
  supportsPreventScroll(): boolean
  /**
   * What made `event`, as Base UI's focus manager tells it: a key's, a
   * pointer's type, or `last` (the last interaction seen) for a focus move.
   */
  interactionType(event: E, last: LayerCloseType): LayerCloseType
  /** Whether `event` is a press no pointer made (assistive technology's). */
  isVirtualPress(event: E): boolean
  /**
   * Runs `run` once the running task's code has run, before any timer or
   * frame (a microtask), as Base UI's focus manager waits.
   */
  queueMicrotask(run: () => void): void
  /** Remembers `node`, which had focus as a popup opened. */
  rememberFocus(node: N): void
  /** The last element remembered that's still on the page, if any. */
  lastFocused(): N | null
}
