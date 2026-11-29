import { describe, expect, it, vi } from 'vitest'
import { createFakeClock } from '../platform/clock.js'
import {
  type AnimationLike,
  type AnimationsEnvironment,
  STARTING_STYLE,
  whenAnimationsFinish,
} from './animations-finished.js'
import {
  initialPresence,
  instantTypeFor,
  presenceFor,
  unmounted,
  withoutTransition,
} from './presence.js'

describe('presence', () => {
  it('mounts an open popup as it first renders, without a starting transition', () => {
    expect(initialPresence(true)).toEqual({
      mounted: true,
      transitionStatus: undefined,
    })
    expect(initialPresence(false)).toEqual({
      mounted: false,
      transitionStatus: undefined,
    })
  })

  it('opens starting, then without a transition; closes ending until it’s unmounted', () => {
    const closed = initialPresence(false)
    const opening = presenceFor(closed, true)
    expect(opening).toEqual({ mounted: true, transitionStatus: 'starting' })
    expect(presenceFor(opening, true)).toBe(opening)
    const open = withoutTransition(opening)
    expect(open).toEqual({ mounted: true, transitionStatus: undefined })
    expect(withoutTransition(open)).toBe(open)

    const closing = presenceFor(open, false)
    expect(closing).toEqual({ mounted: true, transitionStatus: 'ending' })
    expect(presenceFor(closing, false)).toBe(closing)
    // Off the page with no transition at once: no render restarts for it
    expect(unmounted(closing)).toEqual({
      mounted: false,
      transitionStatus: undefined,
    })
    const gone = presenceFor(unmounted(closing), false)
    expect(gone).toEqual({ mounted: false, transitionStatus: undefined })
    expect(unmounted(gone)).toBe(gone)
  })

  it('reopens while exiting without starting again, the ending going a frame later', () => {
    const closing = { mounted: true, transitionStatus: 'ending' } as const
    expect(presenceFor(closing, true)).toBe(closing)
    expect(withoutTransition(closing)).toEqual({
      mounted: true,
      transitionStatus: undefined,
    })
  })
})

describe('instantTypeFor', () => {
  it('skips transitions as Base UI’s popover does', () => {
    const keyboardClick = { detail: 0 }
    const mouseClick = { detail: 1 }
    expect(instantTypeFor(true, 'trigger-press', keyboardClick)).toBe('click')
    expect(instantTypeFor(false, 'trigger-press', keyboardClick)).toBe('click')
    expect(instantTypeFor(true, 'trigger-press', mouseClick)).toBeUndefined()
    expect(instantTypeFor(false, 'trigger-press', mouseClick)).toBeUndefined()
    expect(instantTypeFor(false, 'escape-key', {})).toBe('dismiss')
    expect(instantTypeFor(false, undefined, undefined)).toBe('dismiss')
    expect(instantTypeFor(true, 'escape-key', {})).toBeUndefined()
    expect(instantTypeFor(false, 'focus-out', {})).toBe('focus')
    expect(instantTypeFor(false, 'outside-press', {})).toBeUndefined()
    expect(instantTypeFor(true, 'trigger-hover', {})).toBeUndefined()
  })
})

/** A node's animations and attributes, as a fake page has them. */
function fakeAnimations() {
  const node = {}
  const state = {
    animations: [] as AnimationLike[] | null,
    attributes: new Set<string>(),
    observers: new Set<() => void>(),
    flushed: 0,
  }
  const environment: AnimationsEnvironment<object> = {
    animations: () => state.animations,
    hasAttribute: (_node, name) => state.attributes.has(name),
    observeAttribute(_node, _name, onChange) {
      state.observers.add(onChange)
      return () => state.observers.delete(onChange)
    },
    flush(run) {
      state.flushed += 1
      run()
    },
  }
  const removeAttribute = (name: string) => {
    state.attributes.delete(name)
    for (const observer of [...state.observers]) observer()
  }
  return { node, state, environment, removeAttribute }
}

function animation(): AnimationLike & {
  resolve: () => void
  reject: () => void
  playState: string
} {
  let resolve = () => {}
  let reject = () => {}
  const finished = new Promise<void>((res, rej) => {
    resolve = res
    reject = () => rej(new Error('canceled'))
  })
  finished.catch(() => {})
  return {
    finished,
    pending: false,
    playState: 'running',
    resolve: () => resolve(),
    reject: () => reject(),
  }
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('whenAnimationsFinish', () => {
  it('completes at once, unflushed, when animations can’t be read', () => {
    const { node, state, environment } = fakeAnimations()
    state.animations = null
    const done = vi.fn()

    whenAnimationsFinish(
      environment,
      createFakeClock(),
      node,
      { afterStartingStyle: false },
      done,
    )

    expect(done).toHaveBeenCalledTimes(1)
    expect(state.flushed).toBe(0)
  })

  it('waits a frame, then for the animations running then, flushing', async () => {
    const { node, state, environment } = fakeAnimations()
    const clock = createFakeClock()
    const running = animation()
    // None yet: its exit starts before the frame comes
    state.animations = []
    const done = vi.fn()

    whenAnimationsFinish(
      environment,
      clock,
      node,
      { afterStartingStyle: false },
      done,
    )
    state.animations = [running]
    await tick()
    expect(done).not.toHaveBeenCalled()
    clock.flushFrames()
    await tick()
    expect(done).not.toHaveBeenCalled()

    running.resolve()
    await tick()
    expect(done).toHaveBeenCalledTimes(1)
    expect(state.flushed).toBe(1)
  })

  it('waits for a replacement when one is canceled, and completes once none runs', async () => {
    const { node, state, environment } = fakeAnimations()
    const clock = createFakeClock()
    const first = animation()
    state.animations = [first]
    const done = vi.fn()
    whenAnimationsFinish(
      environment,
      clock,
      node,
      { afterStartingStyle: false },
      done,
    )
    clock.flushFrames()

    const replacement = animation()
    state.animations = [replacement]
    first.reject()
    await tick()
    expect(done).not.toHaveBeenCalled()
    replacement.resolve()
    await tick()
    expect(done).toHaveBeenCalledTimes(1)

    // Canceled, and nothing runs after it: complete
    const lone = animation()
    state.animations = [lone]
    const after = vi.fn()
    whenAnimationsFinish(
      environment,
      clock,
      node,
      { afterStartingStyle: false },
      after,
    )
    clock.flushFrames()
    lone.playState = 'finished'
    lone.reject()
    await tick()
    expect(after).toHaveBeenCalledTimes(1)
  })

  it('waits for the starting style to go, with no frame, when it’s there', async () => {
    const { node, state, environment, removeAttribute } = fakeAnimations()
    const clock = createFakeClock()
    state.attributes.add(STARTING_STYLE)
    const done = vi.fn()

    whenAnimationsFinish(
      environment,
      clock,
      node,
      { afterStartingStyle: true },
      done,
    )
    await tick()
    expect(done).not.toHaveBeenCalled()
    removeAttribute(STARTING_STYLE)
    await tick()
    expect(done).toHaveBeenCalledTimes(1)
    expect(clock.pendingTimers()).toBe(0)
  })

  it('does nothing once canceled', async () => {
    const { node, state, environment } = fakeAnimations()
    const clock = createFakeClock()
    const running = animation()
    state.animations = [running]
    const done = vi.fn()
    const cancel = whenAnimationsFinish(
      environment,
      clock,
      node,
      { afterStartingStyle: false },
      done,
    )
    clock.flushFrames()
    cancel()
    running.resolve()
    await tick()
    expect(done).not.toHaveBeenCalled()

    state.attributes.add(STARTING_STYLE)
    const observed = whenAnimationsFinish(
      environment,
      clock,
      node,
      { afterStartingStyle: true },
      done,
    )
    observed()
    expect(state.observers.size).toBe(0)
  })
})
