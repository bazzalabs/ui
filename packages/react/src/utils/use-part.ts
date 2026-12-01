'use client'

import * as React from 'react'
import { makeEventPreventable, useRender } from './base-ui-render.js'

type Handler = (event: any, ...args: any[]) => unknown

/** What a composed handler reads and writes of Base UI's flag on an event. */
interface PreventableEvent {
  preventBaseUIHandler?: () => void
  baseUIHandlerPrevented?: boolean
}

const isSyntheticEvent = (event: unknown): event is React.SyntheticEvent =>
  event != null && typeof event === 'object' && 'nativeEvent' in event

/**
 * What `scopeFlagToCurrentTarget` keeps of an event's flag: the skip a part's
 * consumer handler called (`preventedOn`, the element it was called on), and
 * a flag that was set before the first part's handler saw the event
 * (`inherited`).
 */
interface FlagState {
  inherited: boolean
  prevented: boolean
  preventedOn: EventTarget | null | undefined
}

const flagStates = /* @__PURE__ */ new WeakMap<object, FlagState>()

/**
 * Scopes Base UI's `event.baseUIHandlerPrevented` to the element whose
 * handler set it (`event.currentTarget`, as React dispatches the event), for
 * the skips called once a part's handler has seen the event: a
 * `preventBaseUIHandler()` call from a part's consumer handler skips the
 * handlers merged on that element (ours, and a Base UI component's), not
 * those of the parts and Base UI components the event bubbles to. A flag set
 * before (by a `render` element's handler, or by Base UI itself lower in the
 * tree) stays Base UI's: everything outside this helper still reads it on
 * every element, as Base UI does, and `composeHandlers` doesn't take it as a
 * skip of ours. Installed once per event, for the rest of its dispatch, since
 * a Base UI component reads the flag after our handler has returned.
 */
function scopeFlagToCurrentTarget(
  event: React.SyntheticEvent & PreventableEvent,
): FlagState {
  const existing = flagStates.get(event)
  if (existing) return existing
  const state: FlagState = {
    inherited: event.baseUIHandlerPrevented === true,
    prevented: false,
    preventedOn: undefined,
  }
  flagStates.set(event, state)
  Object.defineProperty(event, 'baseUIHandlerPrevented', {
    configurable: true,
    enumerable: true,
    get: () => state.inherited || preventedHere(event, state),
    set: (value: boolean) => {
      if (value === true) {
        state.prevented = true
        state.preventedOn = event.currentTarget
      } else {
        state.inherited = false
        state.prevented = false
      }
    },
  })
  return state
}

/** Whether a part's consumer handler skipped the handlers on this element. */
const preventedHere = (event: React.SyntheticEvent, state: FlagState) =>
  state.prevented && state.preventedOn === event.currentTarget

/**
 * Whether the event's default was prevented as it reached each element whose
 * composed handler saw it, by the element: what the handlers inside it (a
 * child's, as the event bubbled) did, before the part's consumer handler
 * ran. The first handler on an element to record it keeps its record (a
 * `render` element's, `recordRenderArrival`, then the outermost composed
 * handler), so a part's composed over another's there (a member's over an
 * engine part's) reads what the event brought, not what the consumer did.
 */
const preventedOnArrival = /* @__PURE__ */ new WeakMap<
  object,
  { target: EventTarget | null; prevented: boolean }
>()

function recordArrival(event: React.SyntheticEvent) {
  const record = preventedOnArrival.get(event)
  if (record && record.target === event.currentTarget) return
  preventedOnArrival.set(event, {
    target: event.currentTarget,
    prevented: event.defaultPrevented,
  })
}

/**
 * Whether something inside the part prevented the event's default before the
 * part saw it: a child's handler, as the event bubbled. What a part's handler
 * skips itself for (rule 3 of "Event handlers" in packages/react/AGENTS.md):
 * the consumer's own `preventDefault()` on the part only blocks the
 * browser's default action, and `event.preventBaseUIHandler()` is the way to
 * skip the part's handler. Read while the event is dispatched.
 */
export function preventedBeforePart(event: React.SyntheticEvent): boolean {
  const record = preventedOnArrival.get(event)
  return record && record.target === event.currentTarget
    ? record.prevented
    : event.defaultPrevented
}

/**
 * One handler for an event both a part and its consumer handle, by the
 * part handler contract ("Event handlers" in packages/react/AGENTS.md): the
 * consumer's handler runs first, and ours (`engine`) after it, unless the
 * consumer called `event.preventBaseUIHandler()`. That skips the handlers
 * on the element it was called on: ours, a part's composed over ours there,
 * and a Base UI component's the composed handler is passed to. It doesn't
 * skip the handlers of the parts the event bubbles to, and a flag set before
 * any part's handler saw the event isn't a skip of ours
 * (`scopeFlagToCurrentTarget`).
 *
 * The consumer's `preventDefault()` doesn't skip ours: it only blocks the
 * browser's default action. A handler of ours that skips an event a child
 * already prevented reads `preventedBeforePart(event)`, which this records.
 */
export function composeHandlers<H extends Handler>(
  consumer: H | undefined,
  engine: H,
): H {
  if (!consumer) return engine
  const composed = ((event: unknown, ...args: unknown[]) => {
    if (!isSyntheticEvent(event)) {
      const result = consumer(event, ...args)
      engine(event, ...args)
      return result
    }
    const preventable = event as React.SyntheticEvent & PreventableEvent
    const flag = makeScopedPreventable(preventable)
    recordArrival(preventable)
    const result = consumer(event, ...args)
    if (!preventedHere(preventable, flag)) engine(event, ...args)
    return result
  }) as H
  // The consumer's half's kept step is the composed handler's too
  const kept = keptSteps.get(consumer)
  if (kept) keptSteps.set(composed, kept)
  return composed
}

/** Base UI's `preventBaseUIHandler()` on the event, scoped to its element. */
function makeScopedPreventable(
  event: React.SyntheticEvent & PreventableEvent,
): FlagState {
  makeEventPreventable(event as Parameters<typeof makeEventPreventable>[0])
  return scopeFlagToCurrentTarget(event)
}

/**
 * The step each `thenAlways` handler keeps (and each `composeHandlers` one
 * whose consumer's half is one), for a `render` element's handler that
 * skips the part's handler to run it anyway (`recordRenderArrival`).
 */
const keptSteps = /* @__PURE__ */ new WeakMap<object, Handler>()

/**
 * The consumer's handler, then `step`, whatever the consumer's handler did
 * (its `preventBaseUIHandler()`, or an error it throws, which still reaches
 * the caller): a part's step that stays out of the skippable half of the
 * part handler contract, because skipping it would break the menu (the part
 * says why). Pass it as the consumer's half to `composeHandlers`, which runs
 * the part's skippable half after it. A `preventBaseUIHandler()` in it (the
 * consumer's, or the step's) is scoped to the element, as `composeHandlers`
 * scopes it, and a `render`
 * element's handler that skips the part's runs the step too
 * (`recordRenderArrival`).
 */
export function thenAlways<H extends Handler>(
  consumer: H | undefined,
  step: H,
): H {
  // Once per event on an element: a step wrapped twice there (a part's
  // `thenAlways` the consumer's half of another's around the same step, a
  // `render` element's recorded handler) runs once. On another element the
  // event reaches, it runs again
  const once = ((event: unknown, ...args: unknown[]) => {
    if (ranOn(event, step)) return undefined
    return step(event, ...args)
  }) as H
  const handler = ((event: unknown, ...args: unknown[]) => {
    if (isSyntheticEvent(event)) {
      makeScopedPreventable(event as React.SyntheticEvent & PreventableEvent)
    }
    if (!consumer) return once(event, ...args)
    return runThenKept(
      () => consumer(event, ...args),
      () => once(event, ...args),
    )
  }) as H
  // A `render` element's handler that skips the part's runs it once too
  keptSteps.set(handler, once)
  return handler
}

/** The steps each event has run, by the element each ran on. */
const stepsRun = /* @__PURE__ */ new WeakMap<
  object,
  WeakMap<object, WeakSet<object>>
>()
/** Where an event has no element (a handler called directly). */
const NO_ELEMENT = {}

/**
 * Whether `step` has run for `event` on the element handling it, marking it
 * run if not. The native event stands for its synthetic ones.
 */
function ranOn(event: unknown, step: object): boolean {
  if (typeof event !== 'object' || event === null) return false
  const native =
    (event as { nativeEvent?: unknown }).nativeEvent ?? (event as object)
  if (typeof native !== 'object' || native === null) return false
  const element =
    ((event as { currentTarget?: unknown }).currentTarget as object | null) ??
    NO_ELEMENT
  let byStep = stepsRun.get(native)
  if (!byStep) {
    byStep = new WeakMap()
    stepsRun.set(native, byStep)
  }
  let elements = byStep.get(step)
  if (!elements) {
    elements = new WeakSet()
    byStep.set(step, elements)
  }
  if (elements.has(element)) return true
  elements.add(element)
  return false
}

/**
 * `run()`, then `kept(threw)`, whether `run` returned or threw. When both
 * throw, `run`'s error is the one that propagates, and `kept`'s is reported
 * on its own (`reportError`, or rethrown from a microtask), so neither hides
 * the other. When only `kept` throws, its error propagates.
 */
function runThenKept<T>(run: () => T, kept: (threw: boolean) => void): T {
  let result: T
  try {
    result = run()
  } catch (error) {
    try {
      kept(true)
    } catch (keptError) {
      if (typeof globalThis.reportError === 'function') {
        globalThis.reportError(keptError)
      } else {
        queueMicrotask(() => {
          throw keptError
        })
      }
    }
    throw error
  }
  kept(false)
  return result
}

const isHandlerKey = (key: string) =>
  key.charCodeAt(0) === 111 /* o */ &&
  key.charCodeAt(1) === 110 /* n */ &&
  key.charCodeAt(2) >= 65 /* A */ &&
  key.charCodeAt(2) <= 90 /* Z */

/**
 * `composeHandlers(consumer, engine)`, the same function while both are: for
 * a handler a part passes on to a hook, a Base UI component or another part.
 */
export function useComposedHandler<H extends Handler>(
  consumer: H | undefined,
  engine: H,
): H {
  return React.useMemo(
    () => composeHandlers(consumer, engine),
    [consumer, engine],
  )
}

/**
 * A part's element props from its own (`engine`) and its consumer's: the
 * part's attributes win, as `{ ...rest, ...ours }` does, and each handler
 * both set is `composeHandlers(consumer's, ours)`. A handler only one of
 * them sets is passed as it is; an `undefined` one counts as unset, as in
 * Base UI's `mergeProps`.
 */
export function composePartProps(
  engine: Record<string, unknown>,
  consumer: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!consumer) return engine
  const props: Record<string, unknown> = { ...consumer, ...engine }
  for (const key in engine) {
    if (!isHandlerKey(key)) continue
    const ours = engine[key]
    const theirs = consumer[key]
    if (typeof ours === 'function' && typeof theirs === 'function') {
      props[key] = composeHandlers(theirs as Handler, ours as Handler)
    } else if (ours === undefined) {
      props[key] = theirs
    }
  }
  return props
}

/**
 * `handler`, recording the event's arrival on its element first. With a
 * `kept` step (the part's handler keeps one, `thenAlways`), the step runs
 * here when Base UI won't run the part's handler: `handler` threw, or
 * called `preventBaseUIHandler()`.
 */
const recordingArrival =
  (handler: Handler, kept: Handler | undefined): Handler =>
  (event, ...args) => {
    if (isSyntheticEvent(event)) recordArrival(event)
    if (!kept) return handler(event, ...args)
    return runThenKept(
      () => handler(event, ...args),
      (threw) => {
        if (threw || (event as PreventableEvent).baseUIHandlerPrevented) {
          kept(event, ...args)
        }
      },
    )
  }

function recordArrivalOn(
  element: unknown,
  keys: string[],
  props?: Record<string, unknown>,
) {
  if (!React.isValidElement(element)) return element
  const own = element.props as Record<string, unknown>
  let wrapped: Record<string, Handler> | undefined
  for (const key of keys) {
    const handler = own[key]
    if (typeof handler !== 'function') continue
    wrapped ??= {}
    const ours = props?.[key]
    wrapped[key] = recordingArrival(
      handler as Handler,
      typeof ours === 'function' ? keptSteps.get(ours) : undefined,
    )
    // The element's handler keeps its own step through the wrap: a part's
    // `render` function's element (a member's inner part, whose handler a
    // step is kept on) recorded again by the part it's rendered through
    const ownKept = keptSteps.get(handler)
    if (ownKept) keptSteps.set(wrapped[key], ownKept)
  }
  return wrapped ? React.cloneElement(element, wrapped) : element
}

/**
 * A part's `render` whose element's handlers count as the consumer's, for
 * each event the part handles (a handler in `props`): Base UI runs a `render`
 * element's handler before the part's, so the part's composed handler would
 * record its `preventDefault()` as a child's (`preventedBeforePart`). Each
 * one records the event's arrival first instead. A `render` function's
 * element is the consumer's too: its handlers record it the same way. Base
 * UI still merges a `render` element's, so their `preventBaseUIHandler()`
 * skips the part's, but not a step it keeps (`thenAlways`): that runs after
 * a `render` element's handler that skips the part's, or throws. A `render`
 * function calls the part's handler itself, or doesn't.
 */
export function recordRenderArrival<Render>(
  render: Render,
  props: Record<string, unknown>,
): Render {
  if (!render) return render
  const keys = Object.keys(props).filter(
    (key) => isHandlerKey(key) && typeof props[key] === 'function',
  )
  if (keys.length === 0) return render
  if (typeof render === 'function') {
    const fn = render as (...args: unknown[]) => unknown
    const wrapped = (...args: unknown[]) => recordArrivalOn(fn(...args), keys)
    // Base UI warns about a `render` function named like a component.
    Object.defineProperty(wrapped, 'name', { value: fn.name })
    return wrapped as Render
  }
  return recordArrivalOn(render, keys, props) as Render
}

export interface UsePartParameters<
  State,
  RenderedElementType extends Element,
  Enabled extends boolean | undefined,
> extends Omit<
    useRender.Parameters<State, RenderedElementType, Enabled>,
    'props'
  > {
  /** The part's own element props: its attributes and its handlers. */
  props?: Record<string, unknown> | undefined
  /**
   * The consumer's element props the part passes through (the rest of its
   * props, with `className` and `style` taken out, as `useRender`'s `props`
   * take them).
   */
  consumer?: Record<string, unknown> | undefined
}

/**
 * `useRender` for a part whose consumer may handle the events it handles:
 * renders `props` over `consumer`, each handler both set composed by the
 * part handler contract (`composePartProps`), and a `render` element's
 * handlers counted as the consumer's too (`recordRenderArrival`).
 */
export function usePart<
  State extends Record<string, unknown>,
  RenderedElementType extends Element,
  Enabled extends boolean | undefined = undefined,
>(
  params: UsePartParameters<State, RenderedElementType, Enabled>,
): useRender.ReturnValue<Enabled> {
  const { props, consumer, render, ...options } = params
  const composed = composePartProps(props ?? {}, consumer)
  // oxlint-disable-next-line bazza/resolve-state-props -- passes its caller's options on; the rule checks `props` and `consumer` at each `usePart` call
  return useRender<State, RenderedElementType, Enabled>({
    ...options,
    render: recordRenderArrival(render, composed),
    props: composed,
  })
}
