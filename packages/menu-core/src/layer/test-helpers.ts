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

  constructor(
    readonly parent: FakeNode | null = null,
    readonly name = '',
  ) {}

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
  const listeners = new Set<(input: Input) => void>()
  let pending: Pending[] = []
  const scrollbarPresses = new WeakSet<FakeEvent>()
  const prevented: FakeEvent[] = []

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
    const event: FakeEvent = { type: input.type, defaultPrevented: false }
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
    dispatch,
    finish,
    /** Reports an event already dispatched once (to a popup's handler). */
    report: (input: Input) => {
      for (const listener of [...listeners]) listener(input)
    },
    prevented,
    node: (parent: FakeNode = body, name = '') => new FakeNode(parent, name),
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
