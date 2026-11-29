import { REASONS } from '../events/reasons.js'

// A popup's presence, as Base UI's popover has it (its `useTransitionStatus`,
// `useOpenChangeComplete` and its store's `instantType`): whether it's
// mounted, the transition it's in, and which transitions it skips. Pure
// rules the binding applies as it renders; the wait for its animations is
// `whenAnimationsFinish`.

/** The transition a popup is in: entering (`starting`), exiting (`ending`). */
export type TransitionStatus = 'starting' | 'ending' | undefined

export interface PresenceState {
  /** Whether it's on the page: open, or exiting. */
  readonly mounted: boolean
  readonly transitionStatus: TransitionStatus
}

/**
 * How a popup is as it first renders: one open then is mounted, without a
 * `starting` transition (a `defaultOpen` popup on page load doesn't animate
 * in), as Base UI's.
 */
export function initialPresence(open: boolean): PresenceState {
  return { mounted: open, transitionStatus: undefined }
}

/**
 * The presence a render of a popup `open` (or not) takes, from the one it
 * had, as Base UI's `useTransitionStatus` sets it while rendering: an open
 * popup not mounted mounts, `starting`; a closed one still mounted is
 * `ending` until its exit completes (`unmounted`); once unmounted, it has no
 * transition. The same object when nothing changes. The `starting` status
 * goes a frame after it opens (`withoutTransition`).
 */
export function presenceFor(
  state: PresenceState,
  open: boolean,
): PresenceState {
  if (open && !state.mounted) {
    return { mounted: true, transitionStatus: 'starting' }
  }
  if (!open && state.mounted && state.transitionStatus !== 'ending') {
    return { mounted: true, transitionStatus: 'ending' }
  }
  if (!open && !state.mounted && state.transitionStatus === 'ending') {
    return { mounted: false, transitionStatus: undefined }
  }
  return state
}

/** The frame after an open: no transition (a reopen while exiting too). */
export function withoutTransition(state: PresenceState): PresenceState {
  return state.transitionStatus === undefined
    ? state
    : { ...state, transitionStatus: undefined }
}

/**
 * Its exit completed, or was cut short (`unmount`): off the page, with no
 * transition (what `presenceFor` would make of it on the next render).
 */
export function unmounted(state: PresenceState): PresenceState {
  return !state.mounted && state.transitionStatus === undefined
    ? state
    : { mounted: false, transitionStatus: undefined }
}

/**
 * Which transition a popup skips, from the open change that made it
 * (`data-instant`): Base UI's popover skips them for a click from the
 * keyboard (`click`), a close by Escape or by nothing it names (`dismiss`),
 * and focus moving out (`focus`); its positioner adds `trigger-change`.
 */
export type InstantType =
  | 'dismiss'
  | 'click'
  | 'focus'
  | 'trigger-change'
  | undefined

/**
 * The `instant` an open change to `open` for `reason` gives the popup, as
 * Base UI's popover store sets it on each change it doesn't see canceled.
 * `event` is the change's: a trigger press with no click count is the
 * keyboard's.
 */
export function instantTypeFor(
  open: boolean,
  reason: string | null | undefined,
  event: unknown,
): InstantType {
  const detail =
    typeof event === 'object' && event !== null && 'detail' in event
      ? (event as { detail: unknown }).detail
      : undefined
  if (reason === REASONS.triggerPress && detail === 0) return 'click'
  if (!open && (reason === REASONS.escapeKey || reason == null)) {
    return 'dismiss'
  }
  if (reason === REASONS.focusOut) return 'focus'
  return undefined
}
