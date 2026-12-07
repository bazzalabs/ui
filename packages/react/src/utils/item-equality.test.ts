import { describe, expect, it } from 'vitest'
import {
  compareItemEquality,
  defaultItemEquality,
  itemIncludes,
  removeItem,
} from './item-equality.js'

describe('item-equality utilities', () => {
  describe('compareItemEquality', () => {
    it('uses Object.is for null and undefined values regardless of comparer', () => {
      const customComparer = () => true // Always return true
      expect(compareItemEquality(null, null, customComparer)).toBe(true)
      expect(compareItemEquality(null, 'apple', customComparer)).toBe(false)
      expect(compareItemEquality('apple', null, customComparer)).toBe(false)
      expect(compareItemEquality(undefined, undefined, customComparer)).toBe(
        true,
      )
      expect(compareItemEquality(undefined, 'apple', customComparer)).toBe(
        false,
      )
    })
  })

  describe('itemIncludes', () => {
    it('returns false for null/undefined collection', () => {
      expect(itemIncludes(null, 'apple', defaultItemEquality)).toBe(false)
      expect(itemIncludes(undefined, 'apple', defaultItemEquality)).toBe(false)
    })

    it('skips undefined items in collection', () => {
      const items = ['apple', undefined, 'cherry'] as (string | undefined)[]
      expect(itemIncludes(items, 'apple', defaultItemEquality)).toBe(true)
      // An undefined slot never matches, not even an undefined value
      expect(itemIncludes(items, undefined, defaultItemEquality)).toBe(false)
    })
  })

  describe('removeItem', () => {
    it('removes matching item from collection', () => {
      const fruits = ['apple', 'banana', 'cherry']
      const result = removeItem(fruits, 'banana', defaultItemEquality)

      expect(result).toEqual(['apple', 'cherry'])
      // Original array should be unchanged
      expect(fruits).toEqual(['apple', 'banana', 'cherry'])
    })

    it('removes every matching item with default equality', () => {
      const fruits = ['apple', 'banana', 'apple', 'cherry']
      const result = removeItem(fruits, 'apple', defaultItemEquality)

      // Both 'apple' strings are equal, so both should be removed
      expect(result).toEqual(['banana', 'cherry'])
    })
  })
})
