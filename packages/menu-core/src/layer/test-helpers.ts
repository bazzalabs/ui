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
 * between (a part claiming the event, preventing its default action). With
 * `stopped`, it waits for `finish` instead, as an event a listener on the
 * way stopped does for the end of its dispatch.
 */
export function createFakePage() {
  const body = new FakeNode(null, 'body')
  /** Every node, in the order they were made (the page's order). */
  const nodes: FakeNode[] = []
  const listeners = new Set<(input: Input) => void>()
  let pending: Pending[] = []
  const microtasks: Array<() => void> = []
  const flushMicrotasks = () => {
    for (let task = microtasks.shift(); task; task = microtasks.shift()) task()
  }
  const scrollbarPresses = new WeakSet<FakeEvent>()
  const prevented: FakeEvent[] = []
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
    isDefaultPrevented: (event) => event.defaultPrevented,
    preventDefault(event) {
      event.defaultPrevented = true
      prevented.push(event)
    },
    stopPropagation(event) {
      event.propagationStopped = true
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
    if (!options.stopped) finish(event)
    return event
  }

  return {
    body,
    environment,
    widths,
    dispatch,
    finish,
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
    listening: () => listeners.size,
    pointerdown: (
      target: FakeNode | null,
      options: Parameters<typeof dispatch>[1] & {
        pointerType?: string
        button?: number
      } = {},
    ) =>
      dispatch(
        {
          type: 'pointerdown',
          target,
          pointerType: options.pointerType ?? 'mouse',
          button: options.button ?? 0,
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
    escape: (options: { composing?: boolean; handled?: boolean } = {}) =>
      dispatch({
        type: 'keydown',
        key: 'Escape',
        composing: options.composing ?? false,
        handled: options.handled ?? false,
      }),
    focusout: (
      target: FakeNode | null,
      relatedTarget: FakeNode | null,
      options: Parameters<typeof dispatch>[1] = {},
    ) => dispatch({ type: 'focusout', target, relatedTarget }, options),
  }
}
