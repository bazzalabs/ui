import type * as React from 'react'
import type { MenuTreeTier } from '../contexts/menu-tree-context.js'
import { isNode } from '../layer/dom-environment.js'

/**
 * A deferred step: the popup's React event when it runs there, nothing when
 * it runs at once.
 */
type DeferredStep = (event?: React.SyntheticEvent) => void

interface Held {
  steps: Array<{ step: DeferredStep; kept: boolean }>
  fallback?: ReturnType<typeof setTimeout>
}

const deferred = /* @__PURE__ */ new WeakMap<Event, Held>()
const ended = /* @__PURE__ */ new WeakSet<Event>()
// The events whose kept steps wait for their fallback (`runHeldKeptSteps`)
const withKeptSteps = /* @__PURE__ */ new Set<Event>()

/** The steps held for `event`, taken: they run once. */
function take(event: Event): Held | undefined {
  withKeptSteps.delete(event)
  const held = deferred.get(event)
  if (!held) return undefined
  deferred.delete(event)
  clearTimeout(held.fallback)
  return held
}

/**
 * Runs `step`, a native listener's handling of `event`, after the consumer's
 * React handlers for it: a document listener runs before React dispatches
 * the event, so for an event on a popup's content (`inPopup`), `step` waits
 * for the event to reach the first menu part that runs the held steps
 * (`runDeferredSteps`: the List's or the Input's keys, before their own
 * Escape handling, else the popup's own handler, after its consumer's). The
 * consumer's handlers on the way see the event first. An event elsewhere
 * has no part's handler to wait for: `step` runs now.
 *
 * A `kept` step runs whatever the consumer's handlers do: if one stops the
 * event's propagation before a part runs it, it runs from a timeout once the
 * dispatch is over (the stopped event never reached Base UI's dismissal
 * either), or sooner, when a gesture's release comes first
 * (`runHeldKeptSteps`). Any other step is dropped then: the consumer
 * skipped it.
 */
export function deferToPopup(
  event: Event,
  inPopup: boolean,
  step: DeferredStep,
  kept = false,
) {
  if (!inPopup) {
    step()
    return
  }
  let held = deferred.get(event)
  if (!held) {
    held = { steps: [] }
    deferred.set(event, held)
  }
  held.steps.push({ step, kept })
  if (kept && held.fallback === undefined) {
    withKeptSteps.add(event)
    held.fallback = setTimeout(() => runKept(event))
  }
}

function runKept(event: Event) {
  const held = take(event)
  if (held) for (const entry of held.steps) if (entry.kept) entry.step()
}

/**
 * Runs every kept step still waiting for its fallback: a gesture's commit
 * (a drag's release, a keyboard span's Shift release or Enter) calls it
 * first, so an Escape a consumer's handler stopped cancels the gesture
 * before a release in the same task commits it. The caller checks the
 * gesture is still on after it.
 */
export function runHeldKeptSteps() {
  for (const event of [...withKeptSteps]) runKept(event)
}

/**
 * Runs the steps `deferToPopup` held for the event, once. Whether a step
 * ended the event (`endHandledEvent`): the part that ran them leaves it
 * then, as the menu's own handling of it.
 */
export function runDeferredSteps(event: React.SyntheticEvent): boolean {
  const held = take(event.nativeEvent)
  if (held) for (const { step } of held.steps) step(event)
  return ended.has(event.nativeEvent)
}

/**
 * Whether `target` is inside a popup of the tree (or a tree nested in it):
 * an inline tree's content, which no popup holds, counts as its popup's.
 */
export function isInTreePopup(
  tier: MenuTreeTier | null,
  target: EventTarget | null,
): boolean {
  if (tier === null || !isNode(target)) return false
  const { elements } = tier.tree
  return (
    elements.popupFor(target as Element) !== null ||
    (tier.inline && elements.owns(target as Element))
  )
}

/**
 * Ends an event a deferred step handled: its default and its propagation,
 * and, on the popup's React event, the popup's Base UI handler for it too
 * (Base UI's own Escape dismissal there).
 */
export function endHandledEvent(event: Event, react?: React.SyntheticEvent) {
  ended.add(event)
  event.preventDefault()
  if (!react) {
    event.stopPropagation()
    return
  }
  react.stopPropagation()
  ;(react as { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.()
}
