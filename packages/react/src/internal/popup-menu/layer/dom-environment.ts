import { platform } from '@base-ui/utils/platform'
import type {
  LayerEnvironment,
  LayerInput,
  PageSnapshot,
} from '@bazza-ui/menu-core'

type DomInput = LayerInput<Node, Event>

const PRESS_EVENTS = [
  'pointerdown',
  'pointerup',
  'pointercancel',
  'mousedown',
  'click',
  'touchstart',
  'touchmove',
  'touchend',
] as const

/** The layer stack's page on the DOM. */
export interface DomLayerEnvironment extends LayerEnvironment<Node, Event> {
  /**
   * A key as a layer reads it, for a popup's own handler to feed it
   * (`LayerController.handle`): nothing inside the popup handled it yet, or
   * the handler wouldn't see it.
   */
  readKey(event: KeyboardEvent): LayerInput<Node, Event>
  /** An event as the page reports it, for a listener of an element's own. */
  read(event: Event): LayerInput<Node, Event> | null
}

const environments = new WeakMap<Document, DomLayerEnvironment>()

/**
 * The layer stack's page, on the DOM (`LayerEnvironment`): one per
 * document. Presses and focus moves are reported in the capture phase,
 * before a listener on the way can stop them; keys once their dispatch is
 * over (at the window), so what handles one on the way has (an overlay
 * inside the layer, a popup's own handler that fed it to the layer).
 */
export function domLayerEnvironment(doc: Document): DomLayerEnvironment {
  let environment = environments.get(doc)
  if (!environment) {
    environment = createDomLayerEnvironment(doc)
    environments.set(doc, environment)
  }
  return environment
}

function createDomLayerEnvironment(doc: Document): DomLayerEnvironment {
  const win = doc.defaultView ?? window
  const composition = trackComposition(doc)

  function toInput(event: Event): DomInput | null {
    const target = targetOf(event)
    switch (event.type) {
      case 'pointerdown': {
        const pointer = event as PointerEvent
        return {
          type: 'pointerdown',
          target,
          event,
          pointerType: pointer.pointerType,
          button: pointer.button,
        }
      }
      case 'pointerup':
      case 'pointercancel':
      case 'mousedown':
        return { type: event.type, target, event }
      case 'click':
        // A click no press made: the keyboard's, assistive technology's,
        // `element.click()`
        return {
          type: 'click',
          target,
          event,
          virtual: isVirtualClick(event as MouseEvent),
        }
      case 'touchstart':
      case 'touchmove':
      case 'touchend': {
        const touch = (event as TouchEvent).touches[0]
        return {
          type: event.type,
          target,
          event,
          point: touch ? { x: touch.clientX, y: touch.clientY } : null,
        }
      }
      case 'keydown':
        // An overlay inside the layer that closed on it prevented it
        return readKey(event as KeyboardEvent, event.defaultPrevented)
      case 'focusout': {
        const related = (event as FocusEvent).relatedTarget
        return {
          type: 'focusout',
          target,
          relatedTarget: related instanceof Node ? related : null,
          event,
        }
      }
      default:
        return null
    }
  }

  const readKey = (event: KeyboardEvent, handled = false): DomInput => ({
    type: 'keydown',
    key: event.key,
    event,
    composing: event.isComposing || composition.composing(),
    handled,
  })

  return {
    scope: doc,
    readKey: (event) => readKey(event),
    read: (event) => toInput(event),
    listen(listener) {
      const report = (event: Event) => {
        const input = toInput(event)
        if (input) listener(input)
      }
      const press = { capture: true, passive: true }
      for (const type of PRESS_EVENTS) doc.addEventListener(type, report, press)
      doc.addEventListener('focusout', report, true)
      win.addEventListener('keydown', report)
      return () => {
        for (const type of PRESS_EVENTS) {
          doc.removeEventListener(type, report, press)
        }
        doc.removeEventListener('focusout', report, true)
        win.removeEventListener('keydown', report)
      }
    },
    afterDispatch(event, run) {
      // Once its dispatch is over (at the window, its last stop), after the
      // listeners on the way: a part's capture handler claiming it, a
      // handler preventing its default action. One stopped on its way runs
      // after its task instead
      let done = false
      const last = (current: Event) => {
        if (current === event) finish()
      }
      const timeout = setTimeout(() => finish())
      const cancel = () => {
        done = true
        clearTimeout(timeout)
        win.removeEventListener(event.type, last)
      }
      const finish = () => {
        if (done) return
        cancel()
        run()
      }
      win.addEventListener(event.type, last)
      return cancel
    },
    isDefaultPrevented: (event) => event.defaultPrevented,
    preventDefault: (event) => event.preventDefault(),
    stopPropagation: (event) => event.stopPropagation(),
    isScrollbarPress: (input) =>
      'target' in input && isScrollbarPress(input.event, input.target),
    snapshotPage: () => snapshotPage(doc),
  }
}

/**
 * The node an event was dispatched to, inside an open shadow root too
 * (`event.target` is its host, from the document), as Base UI's
 * `getTarget` reads it.
 */
function targetOf(event: Event): Node | null {
  const target = event.composedPath?.()[0] ?? event.target
  return target instanceof Node ? target : null
}

/**
 * Base UI's `isVirtualClick`: a click no press made (the keyboard's,
 * assistive technology's, Android TalkBack's, `element.click()`).
 */
function isVirtualClick(event: MouseEvent & { pointerType?: string }) {
  if (event.pointerType === '' && event.isTrusted) return true
  if (platform.os.android && event.pointerType) {
    return event.type === 'click' && event.buttons === 1
  }
  return event.detail === 0 && !event.pointerType
}

/**
 * Whether a text composition (an IME) is in progress. Safari ends it
 * before the `keydown` that ends it, so its end counts a moment later, as
 * Base UI has it.
 */
function trackComposition(doc: Document) {
  let composing = false
  let timeout: ReturnType<typeof setTimeout> | undefined
  doc.addEventListener('compositionstart', () => {
    clearTimeout(timeout)
    composing = true
  })
  doc.addEventListener('compositionend', () => {
    timeout = setTimeout(
      () => {
        composing = false
      },
      platform.engine.webkit ? 5 : 0,
    )
  })
  return { composing: () => composing }
}

const isPageNode = (node: Node | null) =>
  node === null || node.nodeName === 'HTML' || node.nodeName === 'BODY'

/** A node's parent, out of a shadow root to its host. */
const parentOf = (node: Node): Node | null =>
  node.parentNode instanceof ShadowRoot ? node.parentNode.host : node.parentNode

/** The element directly under the body (or the root) holding `target`. */
function topElement(target: Node | null): Node | null {
  let top = target instanceof ShadowRoot ? target.host : target
  while (top && !isPageNode(parentOf(top))) top = parentOf(top)
  return isPageNode(top) ? null : top
}

/**
 * The page as the layer opens: the elements under the body then. One put
 * there later (a toast, an extension's widget) is new, as Base UI's
 * markers tell them.
 */
function snapshotPage(doc: Document): PageSnapshot<Node> {
  const present = new WeakSet<Node>(doc.body ? [...doc.body.children] : [])
  return {
    isNew(target) {
      const top = topElement(target)
      return !!top?.isConnected && !present.has(top)
    },
    release() {},
  }
}

/** Base UI's check of a press landing on its target's scrollbar. */
function isScrollbarPress(event: Event, target: Node | null): boolean {
  if (!(target instanceof HTMLElement) || !(event instanceof MouseEvent)) {
    return false
  }
  const page = isPageNode(target)
  const style = getComputedStyle(target)
  const scrollable = /auto|scroll/
  const canScrollX =
    (page || scrollable.test(style.overflowX)) &&
    target.clientWidth > 0 &&
    target.scrollWidth > target.clientWidth
  const canScrollY =
    (page || scrollable.test(style.overflowY)) &&
    target.clientHeight > 0 &&
    target.scrollHeight > target.clientHeight
  const pressedY =
    canScrollY &&
    (style.direction === 'rtl'
      ? event.offsetX <= target.offsetWidth - target.clientWidth
      : event.offsetX > target.clientWidth)
  const pressedX = canScrollX && event.offsetY > target.clientHeight
  return pressedX || pressedY
}
