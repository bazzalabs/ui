import type { Clock } from '../platform/clock.js'

/** An animation of an element, as the DOM's `Animation` reports it. */
export interface AnimationLike {
  readonly finished: Promise<unknown>
  readonly pending: boolean
  readonly playState: string
}

/**
 * The page the wait for a popup's animations runs on: the DOM's, or a fake
 * one in tests.
 */
export interface AnimationsEnvironment<N> {
  /**
   * `node`'s own animations (not its descendants'), or `null` when they
   * can't be read (no `getAnimations`, or animations disabled): a wait
   * completes at once then.
   */
  animations(node: N): readonly AnimationLike[] | null
  hasAttribute(node: N, name: string): boolean
  /** Calls `onChange` when `node`'s attribute `name` changes; returns what stops it. */
  observeAttribute(node: N, name: string, onChange: () => void): () => void
  /**
   * Runs a completion found once the animations finished: in a synchronous
   * render (React's `flushSync`), so no frame paints between.
   */
  flush(run: () => void): void
}

/** Base UI's attribute while a popup enters. */
export const STARTING_STYLE = 'data-starting-style'

/**
 * Calls `done` once every animation on `node` has finished, as Base UI's
 * `useAnimationsFinished` does: from the next frame (with `afterStartingStyle`,
 * once `data-starting-style` has left it instead, when it's there), it waits
 * for the animations running then; one canceled is waited for again while
 * a replacement runs. With no animations to read, at once (not flushed).
 * Returns what cancels the wait.
 */
export function whenAnimationsFinish<N>(
  environment: AnimationsEnvironment<N>,
  clock: Clock,
  node: N,
  options: { afterStartingStyle: boolean },
  done: () => void,
): () => void {
  let canceled = false
  let frame: unknown = null
  let stopObserving = () => {}
  const cancel = () => {
    canceled = true
    if (frame !== null) clock.cancelFrame(frame)
    stopObserving()
  }
  if (environment.animations(node) === null) {
    done()
    return cancel
  }
  const finish = () => {
    if (!canceled) environment.flush(done)
  }
  const wait = () => {
    const animations = environment.animations(node) ?? []
    Promise.all(animations.map((animation) => animation.finished)).then(
      finish,
      () => {
        if (canceled) return
        const current = environment.animations(node) ?? []
        if (
          current.some(
            (animation) =>
              animation.pending || animation.playState !== 'finished',
          )
        ) {
          wait()
          return
        }
        finish()
      },
    )
  }
  if (
    options.afterStartingStyle &&
    environment.hasAttribute(node, STARTING_STYLE)
  ) {
    stopObserving = environment.observeAttribute(node, STARTING_STYLE, () => {
      if (environment.hasAttribute(node, STARTING_STYLE)) return
      stopObserving()
      wait()
    })
    return cancel
  }
  frame = clock.requestFrame(() => {
    frame = null
    wait()
  })
  return cancel
}
