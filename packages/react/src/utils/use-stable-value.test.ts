import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { shallowEqual, useStableValue } from './use-stable-value.js'

describe('shallowEqual', () => {
  it('compares plain objects by their own keys and arrays by their elements', () => {
    const element = document.createElement('div')
    expect(shallowEqual({ top: 8, bottom: 8 }, { top: 8, bottom: 8 })).toBe(
      true,
    )
    expect(shallowEqual([element, 1], [element, 1])).toBe(true)
    expect(shallowEqual({ top: 8 }, { top: 8, bottom: undefined })).toBe(false)
    expect(shallowEqual({ side: { a: 1 } }, { side: { a: 1 } })).toBe(false)
    expect(shallowEqual([1, 2], [1, 2, 3])).toBe(false)
    expect(shallowEqual([1], { 0: 1 })).toBe(false)
    expect(shallowEqual(Number.NaN, Number.NaN)).toBe(true)
  })

  it('holds an instance equal only to itself, whatever its fields', () => {
    expect(
      shallowEqual(new DOMRect(0, 0, 10, 10), new DOMRect(0, 0, 10, 10)),
    ).toBe(false)
    expect(
      shallowEqual(
        document.createElement('div'),
        document.createElement('div'),
      ),
    ).toBe(false)
    const fn = () => {}
    expect(shallowEqual(fn, fn)).toBe(true)
    expect(
      shallowEqual(
        () => {},
        () => {},
      ),
    ).toBe(false)
  })
})

describe('useStableValue', () => {
  it('keeps the value it had while the new one is equal, and takes one that is not', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useStableValue(value),
      { initialProps: { value: { minLength: 1 } as object | undefined } },
    )
    const first = result.current
    expect(first).toEqual({ minLength: 1 })
    rerender({ value: { minLength: 1 } })
    expect(result.current).toBe(first)

    rerender({ value: { minLength: 2 } })
    expect(result.current).not.toBe(first)
    expect(result.current).toEqual({ minLength: 2 })
    rerender({ value: undefined })
    expect(result.current).toBeUndefined()
  })

  it('sees an object or array changed in place, and gives a new value for it', () => {
    const padding = { top: 8, bottom: 8 }
    const { result, rerender } = renderHook(
      ({ value }) => useStableValue(value),
      { initialProps: { value: padding } },
    )
    const first = result.current
    rerender({ value: padding })
    expect(result.current).toBe(first)

    padding.top = 16
    rerender({ value: padding })
    expect(result.current).not.toBe(first)
    expect(result.current).toEqual({ top: 16, bottom: 8 })

    const boundary = [document.body]
    const list = renderHook(({ value }) => useStableValue(value), {
      initialProps: { value: boundary },
    })
    const firstList = list.result.current
    boundary.push(document.documentElement)
    list.rerender({ value: boundary })
    expect(list.result.current).not.toBe(firstList)
    expect(list.result.current).toEqual([
      document.body,
      document.documentElement,
    ])
  })

  it('keeps an instance or a function as it is', () => {
    const rect = new DOMRect(0, 0, 10, 10)
    const { result } = renderHook(() => useStableValue(rect))
    expect(result.current).toBe(rect)
  })

  it('compares with the equality it is given', () => {
    const byLength = (a: string[], b: string[]) => a.length === b.length
    const { result, rerender } = renderHook(
      ({ value }) => useStableValue(value, byLength),
      { initialProps: { value: ['a'] } },
    )
    const first = result.current
    rerender({ value: ['b'] })
    expect(result.current).toBe(first)
    expect(first).toEqual(['a'])
  })
})
