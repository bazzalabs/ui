// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useBeats } from '../components/landing/scene/playback'
import type { BaseState, Beat } from '../components/landing/scene/types'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('a scene with fewer beats can take over at the end of a longer one', () => {
  const rest: BaseState = { press: false, keys: null, pointer: null }
  const beats = (...keys: string[]): Beat<BaseState>[] =>
    keys.map((key) => [100, { keys: [key] }])
  const long = beats('a', 'b', 'c')
  const short = beats('d')
  const { result, rerender } = renderHook(
    ({ scene }) =>
      useBeats(rest, scene, { active: true, hold: false, restAt: 0 }),
    { initialProps: { scene: long } },
  )
  for (const wait of [700, 100, 100]) act(() => vi.advanceTimersByTime(wait))
  expect(result.current.state.keys).toEqual(['c'])

  rerender({ scene: short })
  expect(result.current.state.keys).toBeNull()
  act(() => vi.advanceTimersByTime(700))
  expect(result.current.state.keys).toEqual(['d'])
})
