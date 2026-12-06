'use client'

import * as React from 'react'

const isPlainObject = (value: object): boolean => {
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/**
 * Whether `a` and `b` hold the same values one level down: two arrays of the
 * same length whose elements are the same (`Object.is`), or two plain objects
 * with the same own keys whose values are. Anything else (an element, a
 * `DOMRect`, a class instance, a function) is equal only to itself.
 */
export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    a === null ||
    b === null
  ) {
    return false
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((element, index) => Object.is(element, b[index]))
    )
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every(
    (key) =>
      Object.hasOwn(b, key) &&
      Object.is(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
  )
}

/**
 * A copy of a plain object or array one level down, which nothing else holds
 * (so a consumer changing theirs in place can't change it); anything else as
 * it is.
 */
function snapshotOf<T>(value: T): T {
  if (Array.isArray(value)) return [...value] as T
  if (typeof value === 'object' && value !== null && isPlainObject(value)) {
    return { ...value }
  }
  return value
}

/**
 * A plain-data prop as the part keeps it: the same value on every render
 * while the prop's fields are `equal` to the last ones it saw (`shallowEqual`
 * by default), so an inline object or array (`deepSearch={{ minLength: 2 }}`)
 * is the same value until one of its fields changes. The part gets its own
 * copy of a plain object or array, compared with the prop each render: an
 * object the consumer changes in place is seen, as a new value, on the next
 * render. Use it where the prop enters its part, before anything memoised on
 * it (see "Prop identity" in packages/react/AGENTS.md).
 */
export function useStableValue<T>(
  value: T,
  equal: (previous: T, next: T) => boolean = shallowEqual,
): T {
  const kept = React.useRef<{ value: T } | null>(null)
  // Only ever replaced by a value that isn't equal to it, so whatever render
  // wrote it last (one that didn't commit included), it's equal to `value`.
  if (kept.current === null || !equal(kept.current.value, value)) {
    kept.current = { value: snapshotOf(value) }
  }
  return kept.current.value
}
