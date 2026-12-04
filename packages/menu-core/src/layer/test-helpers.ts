import type {
  LayerEnvironment,
  LayerInput,
  PageSnapshot,
} from './environment.js'

let created = 0

/**
 * A stand-in for a DOM node: `contains` walks up the parent links, as
 * `Node.contains` does. Each knows when it was put on the page.
 */
export class FakeNode {
  readonly createdAt = ++created
  /** Taken off the page. */
  removed = false
  /** Its host, for a shadow root (`page.shadowRoot`). */
  host: FakeNode | null = null
  /** The body it is, for another document's (`page.frame`). */
  frameBody: FakeNode | null = null
  /** Its attributes (Base UI's marker), by name. */
  readonly attributes = new Map<string, string>()
  /** A portal container, as Base UI's (`nestedPortals`). */
  portal = false

  constructor(
    readonly parent: FakeNode | null = null,
    readonly name = '',
    /** Whether Tab reaches it. */
    readonly tabbable = false,
  ) {}

  get onPage(): boolean {
    for (let node: FakeNode | null = this; node; node = node.parent) {
      if (node.removed) return false
    }
    return true
  }

  contains(other: FakeNode | null): boolean {
    for (let node = other; node; node = node.parent) {
      if (node === this) return true
    }
    return false
  }
}

/** A stand-in for a DOM event. */
export interface FakeEvent {
  readonly type: string
  defaultPrevented: boolean
  propagationStopped?: boolean
  pointerType?: string
  /** A press no pointer made. */
  virtual?: boolean
}

type Input = LayerInput<FakeNode, FakeEvent>
type Without<T> = T extends unknown ? Omit<T, 'event'> : never

interface Pending {
  readonly event: FakeEvent
  readonly run: () => void
}

/**
 * A page for layers to run on. `dispatch` reports an event to the layers
 * listening, then lets it reach its target: what the layers wait for runs
 * (`afterDispatch`), after `onTheWay`, which stands for the listeners
 * between (a part claiming the event, preventing its default action), and
 * what waits for its target before (`atTarget`). With `stopped`, it waits
 * for `finish` instead, as an event a listener past its target stopped
 * does for the end of its dispatch; with `stoppedBeforeTarget`, it doesn't
 * reach its target either.
 */
export function createFakePage() {
  const body = new FakeNode(null, 'body')
  /** Every node, in the order they were made (the page's order). */
  const nodes: FakeNode[] = []
  const listeners = new Set<(input: Input) => void>()
  const atDocument = new Set<(event: FakeEvent) => void>()
  let pending: Pending[] = []
  let atTarget: Pending[] = []
  const microtasks: Array<() => void> = []
  const flushMicrotasks = () => {
    for (let task = microtasks.shift(); task; task = microtasks.shift()) task()
  }
  const scrollbarPresses = new WeakSet<FakeEvent>()
  const prevented: FakeEvent[] = []
  /**
   * Each press a layer asked the page to follow (`holdPress`), with its
   * `end` and whether the layer stopped following it; while `holding` is
   * on, the page follows every press it's asked to.
   */
  const held: Array<{
    event: FakeEvent
    end: () => void
    stopped: boolean
  }> = []
  let holding = true
  /** Each node's width, and the page's, as `widthOnPage` reads them. */
  const widths = new Map<FakeNode, { popup: number; page: number }>()
  const focus = {
    active: null as FakeNode | null,
    /** Each `focus()` call: the node, and its options. */
    calls: [] as Array<
      [FakeNode, { preventScroll: boolean; focusVisible?: boolean }]
    >,
    preventScroll: true,
    /** What had focus as each popup opened, oldest first. */
    remembered: [] as FakeNode[],
  }

  const environment: LayerEnvironment<FakeNode, FakeEvent> = {
    scope: {},
    listen(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    afterDispatch(event, run) {
      const entry = { event, run }
      pending.push(entry)
      return () => {
        pending = pending.filter((other) => other !== entry)
      }
    },
    atTarget(event, run) {
      const entry = { event, run }
      atTarget.push(entry)
      return () => {
        atTarget = atTarget.filter((other) => other !== entry)
      }
    },
    holdPress(event, end) {
      if (!holding) return null
      const entry = { event, end, stopped: false }
      held.push(entry)
      return () => {
        entry.stopped = true
      }
    },
    isDefaultPrevented: (event) => event.defaultPrevented,
    preventDefault(event) {
      event.defaultPrevented = true
      prevented.push(event)
    },
    stopPropagation(event) {
      event.propagationStopped = true
    },
    listenAtDocument(listener) {
      atDocument.add(listener)
      return () => {
        atDocument.delete(listener)
      }
    },
    isScrollbarPress: (input) =>
      'event' in input && scrollbarPresses.has(input.event),
    activeElement: () => focus.active,
    focus(node, options) {
      focus.active = node
      focus.calls.push([node, options])
    },
    firstTabbable(container, options = {}) {
      if (options.self && container.tabbable) return container
      return (
        nodes.find(
          (node) =>
            node !== container && node.tabbable && container.contains(node),
        ) ?? null
      )
    },
    tabbables: (container) =>
      nodes.filter(
        (node) =>
          node.tabbable &&
          node.onPage &&
          node !== container &&
          container.contains(node),
      ),
    tabbableAround(node, direction, skip, options = {}) {
      // The page's order is the order its nodes were made in
      const index = nodes.indexOf(node)
      const after = nodes.slice(index + 1)
      const before = nodes.slice(0, index)
      const candidates =
        direction === 1
          ? [...after, ...(options.wrap ? before : [])]
          : [...before.reverse(), ...(options.wrap ? after.reverse() : [])]
      return (
        candidates.find(
          (other) =>
            other.tabbable &&
            other.onPage &&
            !node.contains(other) &&
            !other.contains(node) &&
            !skip(other),
        ) ?? null
      )
    },
    blur() {
      focus.active = body
    },
    widthOnPage: (node) => (node ? (widths.get(node) ?? null) : null),
    // Its document's body: an iframe's, else the page's (off the page too,
    // as a detached element's document is still its own)
    markRoot: (node) => {
      for (let at: FakeNode | null = node; at; at = at.parent ?? at.host) {
        if (at.frameBody) return at.frameBody
      }
      return body
    },
    childElements: (node) =>
      nodes.filter(
        (child) =>
          child.parent === node && child.name !== 'script' && !child.removed,
      ),
    parentOf: (node) => node.parent,
    shadowHost(node) {
      for (let at: FakeNode | null = node; at; at = at.parent) {
        if (at.host) return at.host
      }
      return null
    },
    nestedPortals(node) {
      let portal: FakeNode | null = node
      while (portal && !portal.portal) portal = portal.parent
      // A stray marker on the page itself holds no popup's portal
      if (!portal || portal === body) return []
      const outer = portal
      return nodes.filter(
        (other) => other !== outer && other.portal && outer.contains(other),
      )
    },
    withAttribute: (root, name) =>
      nodes.filter(
        (node) =>
          node !== root && root.contains(node) && node.attributes.has(name),
      ),
    getAttribute: (node, name) => node.attributes.get(name) ?? null,
    setAttribute(node, name, value) {
      if (value === null) node.attributes.delete(name)
      else node.attributes.set(name, value)
    },
    isOnPage: (node) => node !== null && node !== body && node.onPage,
    supportsPreventScroll: () => focus.preventScroll,
    interactionType(event, last) {
      if (event.type.startsWith('key')) return 'keyboard'
      if (event.type === 'focusout') return last || 'keyboard'
      if (event.pointerType !== undefined) {
        return (event.pointerType || 'keyboard') as typeof last
      }
      return last
    },
    isVirtualPress: (event) => event.virtual === true,
    queueMicrotask(run) {
      microtasks.push(run)
    },
    rememberFocus(node) {
      focus.remembered.push(node)
    },
    lastFocused() {
      for (let index = focus.remembered.length - 1; index >= 0; index--) {
        const node = focus.remembered[index]
        if (node && node !== body && node.onPage) return node
      }
      return null
    },
    snapshotPage(): PageSnapshot<FakeNode> {
      const at = created
      return {
        isNew(target) {
          // The element the page holds it in, as Base UI's markers mark them
          let top = target
          while (top?.parent && top.parent !== body) top = top.parent
          return top !== null && top !== body && top.createdAt > at
        },
        release() {},
      }
    },
  }

  function finish(event: FakeEvent) {
    const due = pending.filter((entry) => entry.event === event)
    pending = pending.filter((entry) => entry.event !== event)
    for (const entry of due) entry.run()
  }

  function dispatch(
    input: Without<Input>,
    options: {
      onTheWay?: (event: FakeEvent) => void
      stopped?: boolean
      /** A listener on its way stopped it before its target. */
      stoppedBeforeTarget?: boolean
      scrollbar?: boolean
    } = {},
  ): FakeEvent {
    const event: FakeEvent = {
      type: input.type,
      defaultPrevented: false,
      ...(input.type === 'pointerdown'
        ? { pointerType: input.pointerType }
        : {}),
    }
    if (options.scrollbar) scrollbarPresses.add(event)
    const full = { ...input, event } as Input
    for (const listener of [...listeners]) listener(full)
    options.onTheWay?.(event)
    if (options.stoppedBeforeTarget) return event
    const due = atTarget.filter((entry) => entry.event === event)
    atTarget = atTarget.filter((entry) => entry.event !== event)
    for (const entry of due) entry.run()
    if (!options.stopped) finish(event)
    return event
  }

  return {
    body,
    held,
    /** Whether the page follows a press a layer asks it to (`holdPress`). */
    setHolding: (on: boolean) => {
      holding = on
    },
    environment,
    widths,
    dispatch,
    finish,
    /** A key reaching the document (`listenAtDocument`). */
    reachDocument: (event: FakeEvent) => {
      for (const listener of [...atDocument]) listener(event)
    },
    /** Reports an event already dispatched once (to a popup's handler). */
    report: (input: Input) => {
      for (const listener of [...listeners]) listener(input)
    },
    prevented,
    /** Runs the microtasks queued, and those they queue. */
    flushMicrotasks,
    /**
     * Lets time run out on `clock`: the microtasks, then the frames, until
     * neither queues more.
     */
    flush(clock: { flushFrames(): void }) {
      flushMicrotasks()
      clock.flushFrames()
      flushMicrotasks()
      clock.flushFrames()
      flushMicrotasks()
    },
    focus,
    node: (parent: FakeNode = body, name = '', tabbable = false) => {
      const node = new FakeNode(parent, name, tabbable)
      nodes.push(node)
      return node
    },
    /** A shadow root attached to `host`: off the page's tree, as the DOM's. */
    shadowRoot: (host: FakeNode) => {
      const root = new FakeNode(null, 'shadow root')
      root.host = host
      return root
    },
    /** The page's marked nodes, by name, in the page's order. */
    marked: () =>
      nodes
        .filter((node) => node.attributes.has('data-base-ui-inert'))
        .map((node) => node.name),
    /** The page's nodes `aria-hidden="true"`, by name, in the page's order. */
    hidden: () =>
      nodes
        .filter((node) => node.attributes.get('aria-hidden') === 'true')
        .map((node) => node.name),
    /** Another document's body (an iframe's), for a popup portaled there. */
    frame: (name = 'frame body') => {
      const frameBody = new FakeNode(null, name)
      frameBody.frameBody = frameBody
      nodes.push(frameBody)
      return frameBody
    },
    listening: () => listeners.size,
    pointerdown: (
      target: FakeNode | null,
      options: Parameters<typeof dispatch>[1] & {
        pointerType?: string
        button?: number
        clickTrigger?: boolean
      } = {},
    ) =>
      dispatch(
        {
          type: 'pointerdown',
          target,
          pointerType: options.pointerType ?? 'mouse',
          button: options.button ?? 0,
          clickTrigger: options.clickTrigger,
        },
        options,
      ),
    /**
     * A touch's tap on `target`, in the order browsers dispatch it: the
     * pointer and touch events, then the compatibility mouse events
     * (`mouseup` left out: no layer reads it). `held` runs while the finger
     * is down. Returns the compatibility `mousedown`.
     */
    tap(target: FakeNode | null, options: { held?: () => void } = {}) {
      dispatch({ type: 'pointerdown', target, pointerType: 'touch', button: 0 })
      dispatch({ type: 'touchstart', target, point: { x: 0, y: 0 } })
      options.held?.()
      dispatch({ type: 'pointerup', target })
      dispatch({ type: 'touchend', target, point: null })
      const mousedown = dispatch({ type: 'mousedown', target })
      dispatch({ type: 'click', target, virtual: false })
      return mousedown
    },
    /**
     * A mouse's whole click on `target`: down, up and click (`mouseup` left
     * out: no layer reads it).
     */
    click(
      target: FakeNode | null,
      options: Parameters<typeof dispatch>[1] = {},
    ) {
      dispatch({ type: 'pointerdown', target, pointerType: 'mouse', button: 0 })
      dispatch({ type: 'mousedown', target })
      dispatch({ type: 'pointerup', target })
      return dispatch({ type: 'click', target, virtual: false }, options)
    },
    escape: (
      options: {
        composing?: boolean
        handled?: boolean
        propagates?: boolean
      } = {},
    ) =>
      dispatch({
        type: 'keydown',
        key: 'Escape',
        composing: options.composing ?? false,
        handled: options.handled ?? false,
        propagates: options.propagates ?? false,
      }),
    focusout: (
      target: FakeNode | null,
      relatedTarget: FakeNode | null,
      options: Parameters<typeof dispatch>[1] = {},
    ) => dispatch({ type: 'focusout', target, relatedTarget }, options),
  }
}
