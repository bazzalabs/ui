import { Popover } from '@base-ui/react/popover'
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DropdownMenu } from '../index.js'

// A handle another component made (Base UI's popover's, cast past the
// types): it can't open a dropdown menu, and says so in development
describe('a handle DropdownMenu.createHandle() didn’t make', () => {
  const foreign = () =>
    Popover.createHandle() as unknown as DropdownMenu.Handle<unknown>

  it.each([
    [
      'its root',
      () => <DropdownMenu.Root handle={foreign()}>{null}</DropdownMenu.Root>,
    ],
    ['a detached trigger', () => <DropdownMenu.Trigger handle={foreign()} />],
  ])('throws on %s, pointing to DropdownMenu.createHandle()', (_, element) => {
    // React reports the error it rethrows
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(() => render(element())).toThrow(
        /must be created with `DropdownMenu.createHandle\(\)`/,
      )
    } finally {
      error.mockRestore()
    }
  })
})
