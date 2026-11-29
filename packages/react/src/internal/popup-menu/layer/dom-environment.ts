import { platform } from '@base-ui/utils/platform'
import type {
  LayerCloseType,
  LayerEnvironment,
  LayerInput,
  PageSnapshot,
} from '@bazza-ui/menu-core'
import { getTabbables } from '../utils/tabbables.js'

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

  let preventScroll: boolean | undefined
  // What had focus as each popup opened, newest last (Base UI's stack)
  const remembered: Array<WeakRef<Node>> = []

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
    activeElement() {
      let active: Element | null = doc.activeElement
      while (active?.shadowRoot?.activeElement) {
        active = active.shadowRoot.activeElement
      }
      return active
    },
    focus(node, options) {
      ;(node as Partial<HTMLElement>).focus?.(options as FocusOptions)
    },
    firstTabbable(container, options = {}) {
      if (container.nodeType !== Node.ELEMENT_NODE) return null
      return (
        getTabbables(container as HTMLElement).find(
          (element) =>
            (options.self || element !== container) && canTakeFocus(element),
        ) ?? null
      )
    },
    tabbables(container) {
      if (container.nodeType !== Node.ELEMENT_NODE) return []
      return getTabbables(container as HTMLElement).filter(
        (element) => element !== container && canTakeFocus(element),
      )
    },
    tabbableAround(node, direction, skip, options = {}) {
      const body = node.ownerDocument?.body
      if (!body) return null
      const page = getTabbables(body).filter(
        (element) =>
          (node.compareDocumentPosition(element) &
            (CONTAINS | CONTAINED_BY)) ===
            0 &&
          element !== node &&
          canTakeFocus(element) &&
          !skip(element),
      )
      const after = page.filter(
        (element) => (node.compareDocumentPosition(element) & FOLLOWING) !== 0,
      )
      const before = page.filter(
        (element) => (node.compareDocumentPosition(element) & PRECEDING) !== 0,
      )
      const around =
        direction === 1
          ? [...after, ...(options.wrap ? before : [])]
          : [...before.reverse(), ...(options.wrap ? after.reverse() : [])]
      return around[0] ?? null
    },
    blur() {
      let active: Element | null = doc.activeElement
      while (active?.shadowRoot?.activeElement) {
        active = active.shadowRoot.activeElement
      }
      ;(active as Partial<HTMLElement> | null)?.blur?.()
    },
    // The popup's own document, not the one the layer opened on: a portal
    // into an iframe may find its container a commit later
    markRoot: (node) =>
      node.nodeType === DOCUMENT
        ? (node as Document).body
        : (node.ownerDocument?.body ?? null),
    // By node type, not `instanceof`: a popup portaled into an iframe has
    // that window's classes
    childElements: (node) =>
      'children' in node
        ? [...(node as ParentNode).children].filter(
            (child) => child.nodeName.toLowerCase() !== 'script',
          )
        : [],
    parentOf: (node) => node.parentNode,
    shadowHost(node) {
      for (let at: Node | null = node; at; at = at.parentNode) {
        if (at.nodeType === DOCUMENT_FRAGMENT && 'host' in at) {
          return (at as ShadowRoot).host
        }
      }
      return null
    },
    nestedPortals(node) {
      if (node.nodeType !== ELEMENT) return []
      const portal = (node as Element).closest(PORTALS)
      // A stray marker on the page itself (its body) holds no popup's portal
      if (!portal || isPageNode(portal)) return []
      return [...portal.querySelectorAll(PORTALS)]
    },
    withAttribute: (root, name) =>
      'querySelectorAll' in root
        ? [...(root as ParentNode).querySelectorAll(`[${name}]`)]
        : [],
    getAttribute: (node, name) =>
      node.nodeType === ELEMENT ? (node as Element).getAttribute(name) : null,
    setAttribute(node, name, value) {
      if (node.nodeType !== ELEMENT) return
      const element = node as Element
      if (value === null) element.removeAttribute(name)
      else element.setAttribute(name, value)
    },
    widthOnPage(node) {
      // As Base UI's touch rule: the element's layout width, and the page's
      // without its scrollbar
      if (!(node instanceof HTMLElement)) return null
      const page = node.ownerDocument.documentElement.clientWidth
      return { popup: node.offsetWidth, page }
    },
    isOnPage: (node) => !!node?.isConnected && !isPageNode(node),
    supportsPreventScroll: () => {
      preventScroll ??= takesPreventScroll(doc)
      return preventScroll
    },
    interactionType,
    queueMicrotask: (run) => win.queueMicrotask(run),
    rememberFocus(node) {
      // As Base UI's stack: never the page itself, and nothing gone
      for (let index = remembered.length - 1; index >= 0; index--) {
        if (!remembered[index]?.deref()?.isConnected) {
          remembered.splice(index, 1)
        }
      }
      if (isPageNode(node)) return
      remembered.push(new WeakRef(node))
      if (remembered.length > REMEMBERED_LIMIT) remembered.shift()
    },
    lastFocused() {
      for (let index = remembered.length - 1; index >= 0; index--) {
        const node = remembered[index]?.deref()
        if (node?.isConnected && !isPageNode(node)) return node
      }
      return null
    },
    isVirtualPress: (event) =>
      (event instanceof MouseEvent && isVirtualClick(event)) ||
      (event instanceof PointerEvent && isVirtualPointerEvent(event)),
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

const REMEMBERED_LIMIT = 20

/**
 * Marks the focus guards around a popup's content. They're `aria-hidden`,
 * which keeps them out of `getTabbables`: never a focus target.
 */
export const LAYER_FOCUS_GUARD = 'data-layer-focus-guard'

/**
 * Marks a popup's portal container, as Base UI's `data-base-ui-portal`
 * marks its: the marks outside a popup leave alone the portals nested in
 * its own (`nestedPortals`), open or not. A portal of the layer's renders
 * one of the two.
 */
export const LAYER_PORTAL = 'data-layer-portal'
const PORTALS = `[data-base-ui-portal], [${LAYER_PORTAL}]`
const DOCUMENT = 9 // Node.DOCUMENT_NODE
const ELEMENT = 1 // Node.ELEMENT_NODE
const DOCUMENT_FRAGMENT = 11 // Node.DOCUMENT_FRAGMENT_NODE

/**
 * A backdrop's `clip-path`, cut out around `element` where it is now, as
 * Base UI's internal backdrop has it; none without one.
 */
export function cutoutClipPath(element: Element | null): string | undefined {
  if (!element) return undefined
  const { left, top, right, bottom } = element.getBoundingClientRect()
  return `polygon(0% 0%,100% 0%,100% 100%,0% 100%,0% 0%,${left}px ${top}px,${left}px ${bottom}px,${right}px ${bottom}px,${right}px ${top}px,${left}px ${top}px)`
}

const SAVED_TABINDEX = 'data-layer-tabindex'

/** Takes a popup's content out of Tab's order, and puts it back. */
export interface FocusInside {
  disable(): void
  enable(): void
}

/**
 * Takes the tabbable elements inside `container` out of Tab's order (their
 * own `tabindex` kept aside), as Base UI's `disableFocusInside` does while
 * focus is outside a popup: Tab across the page passes it by. While they're
 * out, a `tabindex` their owner writes (a roving List's) is the one to put
 * back, and an element that becomes tabbable, or mounts, goes out too.
 */
export function focusInside(container: HTMLElement): FocusInside {
  let observer: MutationObserver | null = null
  const takeOut = () => {
    for (const element of getTabbables(container)) {
      if (element === container || element.hasAttribute(SAVED_TABINDEX))
        continue
      element.setAttribute(
        SAVED_TABINDEX,
        element.getAttribute('tabindex') ?? '',
      )
      element.setAttribute('tabindex', '-1')
    }
    // Its own writes aren't news
    observer?.takeRecords()
  }
  /**
   * Keeps the owner's latest `tabindex` aside for each element taken out
   * that `records` wrote to: read once per element, however many writes.
   */
  const keepOwnerWrites = (records: MutationRecord[]) => {
    const written = new Set<Element>()
    for (const record of records) {
      const element = record.target as Element
      if (record.type !== 'attributes' || !element.hasAttribute(SAVED_TABINDEX))
        continue
      if (written.has(element)) continue
      written.add(element)
      element.setAttribute(
        SAVED_TABINDEX,
        element.getAttribute('tabindex') ?? '',
      )
    }
    return written
  }
  const onMutations = (records: MutationRecord[]) => {
    for (const element of keepOwnerWrites(records)) {
      if (element.getAttribute('tabindex') !== '-1') {
        element.setAttribute('tabindex', '-1')
      }
    }
    takeOut()
  }
  return {
    disable() {
      takeOut()
      const MutationObserverClass =
        container.ownerDocument.defaultView?.MutationObserver
      if (observer || !MutationObserverClass) return
      observer = new MutationObserverClass(onMutations)
      observer.observe(container, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['tabindex'],
      })
    },
    enable() {
      // A write not delivered yet (one in this task) is the owner's too
      if (observer) keepOwnerWrites(observer.takeRecords())
      observer?.disconnect()
      observer = null
      for (const element of container.querySelectorAll(`[${SAVED_TABINDEX}]`)) {
        const tabindex = element.getAttribute(SAVED_TABINDEX)
        element.removeAttribute(SAVED_TABINDEX)
        if (tabindex) element.setAttribute('tabindex', tabindex)
        else element.removeAttribute('tabindex')
      }
    },
  }
}

const FOLLOWING = 4 // Node.DOCUMENT_POSITION_FOLLOWING
const PRECEDING = 2 // Node.DOCUMENT_POSITION_PRECEDING
const CONTAINS = 8 // Node.DOCUMENT_POSITION_CONTAINS
const CONTAINED_BY = 16 // Node.DOCUMENT_POSITION_CONTAINED_BY

/**
 * Whether a tabbable element can take focus, as Base UI's `tabbable`
 * checks it: not disabled (a disabled fieldset's too), not hidden by its
 * styles or its ancestors' (where `checkVisibility` isn't there, as in
 * jsdom, by their `display`).
 */
function canTakeFocus(element: HTMLElement): boolean {
  if (element.matches(':disabled')) return false
  const view = element.ownerDocument.defaultView
  const visibility = view?.getComputedStyle(element).visibility
  if (visibility === 'hidden' || visibility === 'collapse') return false
  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility()
  }
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (view?.getComputedStyle(node).display === 'none') return false
  }
  return true
}

/**
 * Base UI's `isVirtualPointerEvent`: a pointer event assistive technology
 * made (a screen reader's, on Android and iOS too).
 */
function isVirtualPointerEvent(event: PointerEvent) {
  if (!platform.os.android && event.width === 0 && event.height === 0) {
    return true
  }
  if (
    platform.os.android &&
    event.width === 1 &&
    event.height === 1 &&
    event.pressure === 0 &&
    event.detail === 0 &&
    event.pointerType === 'mouse'
  ) {
    return true
  }
  // iOS VoiceOver gives 0.333… for both
  return (
    event.width < 1 &&
    event.height < 1 &&
    event.pressure === 0 &&
    event.detail === 0 &&
    event.pointerType === 'touch'
  )
}

/**
 * Base UI's focus manager's `getEventType`: what made `event`, or `last`
 * (the last pointer or key seen) for a focus move.
 */
function interactionType(event: Event, last: LayerCloseType): LayerCloseType {
  if (event instanceof KeyboardEvent) return 'keyboard'
  if (event instanceof FocusEvent) return last || 'keyboard'
  if ('pointerType' in event) {
    return ((event as PointerEvent).pointerType || 'keyboard') as LayerCloseType
  }
  if ('touches' in event) return 'touch'
  if (event instanceof MouseEvent) {
    return last || (event.detail === 0 ? 'keyboard' : 'mouse')
  }
  return ''
}

/** Whether `focus()` reads `preventScroll` here, as Base UI checks it. */
function takesPreventScroll(doc: Document): boolean {
  let read = false
  doc.createElement('div').focus({
    get preventScroll() {
      read = true
      return false
    },
  })
  return read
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
