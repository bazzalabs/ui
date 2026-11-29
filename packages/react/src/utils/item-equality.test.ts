import { describe, expect, it } from 'vitest'
import {
  compareItemEquality,
  defaultItemEquality,
  itemIncludes,
  removeItem,
} from './item-equality.js'

describe('item-equality utilities', () => {
  describe('defaultItemEquality', () => {
    it('returns true for identical primitives', () => {
      expect(defaultItemEquality('apple', 'apple')).toBe(true)
      expect(defaultItemEquality(1, 1)).toBe(true)
      expect(defaultItemEquality(true, true)).toBe(true)
      // Object.is semantics, not ===
      expect(defaultItemEquality(Number.NaN, Number.NaN)).toBe(true)
      expect(defaultItemEquality(0, -0)).toBe(false)
    })

    it('returns false for different primitives', () => {
      expect(defaultItemEquality('apple', 'banana')).toBe(false)
      expect(defaultItemEquality(1, 2)).toBe(false)
      expect(defaultItemEquality(true, false)).toBe(false)
    })

    it('returns true for same object reference', () => {
      const obj = { id: 1, name: 'Apple' }
      expect(defaultItemEquality(obj, obj)).toBe(true)
    })

    it('returns false for different object references with same content', () => {
      const obj1 = { id: 1, name: 'Apple' }
      const obj2 = { id: 1, name: 'Apple' }
      expect(defaultItemEquality(obj1, obj2)).toBe(false)
    })

    it('handles null and undefined', () => {
      expect(defaultItemEquality(null, null)).toBe(true)
      expect(defaultItemEquality(undefined, undefined)).toBe(true)
      expect(defaultItemEquality(null, undefined)).toBe(false)
      expect(defaultItemEquality('apple', null)).toBe(false)
    })
  })

  describe('compareItemEquality', () => {
    it('uses the provided comparer for non-null values', () => {
      const idComparer = (a: { id: number }, b: { id: number }) => a.id === b.id
      const obj1 = { id: 1, name: 'Apple' }
      const obj2 = { id: 1, name: 'Different Name' }
      const obj3 = { id: 2, name: 'Banana' }

      expect(compareItemEquality(obj1, obj2, idComparer)).toBe(true)
      expect(compareItemEquality(obj1, obj3, idComparer)).toBe(false)
    })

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
    it('returns true when value is found with default equality', () => {
      const fruits = ['apple', 'banana', 'cherry']
      expect(itemIncludes(fruits, 'banana', defaultItemEquality)).toBe(true)
    })

    it('returns false when value is not found', () => {
      const fruits = ['apple', 'banana', 'cherry']
      expect(itemIncludes(fruits, 'mango', defaultItemEquality)).toBe(false)
    })

    it('returns false for empty collection', () => {
      expect(itemIncludes([], 'apple', defaultItemEquality)).toBe(false)
    })

    it('returns false for null/undefined collection', () => {
      expect(itemIncludes(null, 'apple', defaultItemEquality)).toBe(false)
      expect(itemIncludes(undefined, 'apple', defaultItemEquality)).toBe(false)
    })

    it('finds objects using custom equality comparer', () => {
      const items = [
        { id: 1, name: 'Apple' },
        { id: 2, name: 'Banana' },
        { id: 3, name: 'Cherry' },
      ]
      const idComparer = (a: { id: number }, b: { id: number }) => a.id === b.id

      expect(
        itemIncludes(items, { id: 2, name: 'Different' }, idComparer),
      ).toBe(true)
      expect(itemIncludes(items, { id: 99, name: 'Missing' }, idComparer)).toBe(
        false,
      )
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

    it('returns same items if value not found', () => {
      const fruits = ['apple', 'banana', 'cherry']
      const result = removeItem(fruits, 'mango', defaultItemEquality)

      expect(result).toEqual(['apple', 'banana', 'cherry'])
    })

    it('removes every matching item with default equality', () => {
      const fruits = ['apple', 'banana', 'apple', 'cherry']
      const result = removeItem(fruits, 'apple', defaultItemEquality)

      // Both 'apple' strings are equal, so both should be removed
      expect(result).toEqual(['banana', 'cherry'])
    })

    it('removes objects using custom equality comparer', () => {
      const items = [
        { id: 1, name: 'Apple' },
        { id: 2, name: 'Banana' },
        { id: 3, name: 'Cherry' },
      ]
      const idComparer = (a: { id: number }, b: { id: number }) => a.id === b.id

      const result = removeItem(
        items,
        { id: 2, name: 'Different Name' },
        idComparer,
      )

      expect(result).toHaveLength(2)
      expect(result.map((i) => i.id)).toEqual([1, 3])
    })

    it('returns empty array when removing from empty collection', () => {
      const result = removeItem([], 'apple', defaultItemEquality)
      expect(result).toEqual([])
    })
  })

  describe('argument order', () => {
    it('calls the comparer with the item value first and the selected value second', () => {
      const calls: unknown[][] = []
      const comparer = (itemValue: unknown, selectedValue: unknown) => {
        calls.push([itemValue, selectedValue])
        return false
      }
      itemIncludes(['selected'], 'item', comparer)
      removeItem(['selected'], 'item', comparer)
      expect(calls).toEqual([
        ['item', 'selected'],
        ['item', 'selected'],
      ])
    })
  })
})
