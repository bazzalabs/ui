import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Select } from '../select/index.js'
import { type ItemsEntry, resolveItemFromItems } from './items.js'

const labelOf = (items: ItemsEntry[], key: string) =>
  resolveItemFromItems(items, key)?.label

describe('resolveItemFromItems, the array form', () => {
  it('finds the first entry with a value, and a null value under the empty key', () => {
    const items: ItemsEntry[] = [
      { value: null, label: 'None' },
      { value: 'a', label: 'A', keywords: ['first'] },
      { value: 'a', label: 'A again' },
    ]
    expect(resolveItemFromItems(items, 'a')).toEqual({
      label: 'A',
      keywords: ['first'],
    })
    expect(labelOf(items, '')).toBe('None')
    expect(labelOf(items, 'b')).toBeUndefined()
  })

  // A consumer may change the array it passes in place: each lookup sees it
  // as it is now, as a scan of the array would.
  it('sees an entry pushed onto the same array', () => {
    const items: ItemsEntry[] = [{ value: 'a', label: 'A' }]
    expect(labelOf(items, 'a')).toBe('A')
    expect(labelOf(items, 'b')).toBeUndefined()
    items.push({ value: 'b', label: 'B' })
    expect(labelOf(items, 'b')).toBe('B')
    expect(labelOf(items, 'a')).toBe('A')
  })

  it('sees an entry replaced in the same array', () => {
    const items: ItemsEntry[] = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ]
    expect(labelOf(items, 'b')).toBe('B')
    items[1] = { value: 'b', label: 'B, renamed' }
    expect(labelOf(items, 'b')).toBe('B, renamed')
    items[0] = { value: 'c', label: 'C' }
    expect(labelOf(items, 'a')).toBeUndefined()
    expect(labelOf(items, 'c')).toBe('C')
  })

  it('sees entries spliced out of, or into, the same array', () => {
    const items: ItemsEntry[] = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C' },
    ]
    expect(labelOf(items, 'c')).toBe('C')
    items.splice(0, 1)
    expect(labelOf(items, 'a')).toBeUndefined()
    expect(labelOf(items, 'c')).toBe('C')
    items.splice(0, 0, { value: 'z', label: 'Z' })
    expect(labelOf(items, 'b')).toBe('B')
    expect(labelOf(items, 'z')).toBe('Z')
  })
})

describe('Select.Value with an items array changed in place', () => {
  function Field({ items, value }: { items: ItemsEntry[]; value: string }) {
    return (
      <Select.Root value={value} items={items}>
        <Select.Trigger>
          <Select.Value data-testid="value" placeholder="Pick" />
        </Select.Trigger>
      </Select.Root>
    )
  }

  it('shows the label of an entry pushed onto the same array', () => {
    const items: ItemsEntry[] = [{ value: 'apple', label: 'Apple' }]
    const { rerender } = render(<Field items={items} value="apple" />)
    expect(screen.getByTestId('value')).toHaveTextContent('Apple')
    items.push({ value: 'cherry', label: 'Cherry!' })
    rerender(<Field items={items} value="cherry" />)
    expect(screen.getByTestId('value')).toHaveTextContent('Cherry!')
  })
})
