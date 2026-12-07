import { describe, expect, it } from 'vitest'
import { resolveLabel, stringifyAsValue } from './resolve-value-label.js'

describe('resolve-value-label utilities', () => {
  describe('resolveLabel', () => {
    describe('with primitive values', () => {
      it('returns empty string for null', () => {
        expect(resolveLabel(null)).toBe('')
      })

      it('returns empty string for undefined', () => {
        expect(resolveLabel(undefined)).toBe('')
      })
    })

    describe('with { label } shaped objects', () => {
      it('auto-detects and uses the label property', () => {
        expect(resolveLabel({ label: 'Apple' })).toBe('Apple')
        expect(resolveLabel({ id: 1, label: 'Banana' })).toBe('Banana')
        expect(resolveLabel({ value: 'cherry', label: 'Cherry Fruit' })).toBe(
          'Cherry Fruit',
        )
      })

      it('falls back to String() if label is not a string', () => {
        expect(resolveLabel({ label: 123 })).toBe('[object Object]')
        expect(resolveLabel({ label: null })).toBe('[object Object]')
      })
    })

    describe('with custom itemToStringLabel function', () => {
      it('uses the custom function for object values', () => {
        interface Fruit {
          id: number
          name: string
        }
        const customLabel = (v: Fruit) => `${v.name} (ID: ${v.id})`
        expect(resolveLabel({ id: 1, name: 'Apple' }, customLabel)).toBe(
          'Apple (ID: 1)',
        )
      })

      it('takes precedence over auto-detected label property', () => {
        const customLabel = (v: { label: string }) =>
          `Custom: ${v.label.toUpperCase()}`
        expect(resolveLabel({ label: 'Apple' }, customLabel)).toBe(
          'Custom: APPLE',
        )
      })
    })

    describe('edge cases', () => {
      it('handles empty string label', () => {
        expect(resolveLabel({ label: '' })).toBe('')
      })
    })
  })

  describe('stringifyAsValue', () => {
    describe('with primitive values', () => {
      it('returns empty string for null', () => {
        expect(stringifyAsValue(null)).toBe('')
      })

      it('returns empty string for undefined', () => {
        expect(stringifyAsValue(undefined)).toBe('')
      })
    })

    describe('with { value } shaped objects', () => {
      it('auto-detects and uses the value property', () => {
        expect(stringifyAsValue({ value: 'apple' })).toBe('apple')
        expect(stringifyAsValue({ value: 123 })).toBe('123')
        expect(stringifyAsValue({ value: 'cherry', label: 'Cherry' })).toBe(
          'cherry',
        )
      })
    })

    describe('with custom itemToStringValue function', () => {
      it('uses the custom function for object values', () => {
        interface Fruit {
          id: number
          name: string
        }
        const customValue = (v: Fruit) => String(v.id)
        expect(stringifyAsValue({ id: 123, name: 'Apple' }, customValue)).toBe(
          '123',
        )
      })

      it('takes precedence over auto-detected value property', () => {
        const customValue = (v: { value: string }) => `custom-${v.value}`
        expect(stringifyAsValue({ value: 'apple' }, customValue)).toBe(
          'custom-apple',
        )
      })
    })

    describe('edge cases', () => {
      it('handles empty string value', () => {
        expect(stringifyAsValue({ value: '' })).toBe('')
      })

      it('handles null value property', () => {
        expect(stringifyAsValue({ value: null })).toBe('null')
      })
    })
  })
})
