import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Combobox } from '../../combobox/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'

/**
 * A kept-mounted popup's List measures its rows again when it opens again:
 * its close completing reset the row width, and its rows, still mounted,
 * don't queue again on their own.
 */

afterEach(cleanup)

let setOpen: (open: boolean) => void = () => {}
function useOpen() {
  const [open, set] = React.useState(true)
  setOpen = set
  return [open, set] as const
}

const WIDE = { width: 240, display: 'block' } as const

const MEMBERS: { name: string; Menu: () => React.ReactElement }[] = [
  {
    name: 'DropdownMenu',
    Menu: () => {
      const [open, set] = useOpen()
      return (
        <DropdownMenu.Root open={open} onOpenChange={set}>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal keepMounted>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup data-testid="popup">
                <DropdownMenu.Surface>
                  <DropdownMenu.List measureRowWidth>
                    <DropdownMenu.Item style={WIDE}>Wide</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )
    },
  },
  {
    name: 'Select',
    Menu: () => {
      const [open, set] = useOpen()
      return (
        <Select.Root open={open} onOpenChange={set}>
          <Select.Trigger>Pick</Select.Trigger>
          <Select.Portal keepMounted>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Surface>
                  <Select.List measureRowWidth>
                    <Select.Item value="wide" style={WIDE}>
                      Wide
                    </Select.Item>
                  </Select.List>
                </Select.Surface>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      )
    },
  },
  {
    name: 'Combobox',
    Menu: () => {
      const [open, set] = useOpen()
      return (
        <Combobox.Root open={open} onOpenChange={set}>
          <Combobox.Input />
          <Combobox.Portal keepMounted>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="popup">
                <Combobox.Surface>
                  <Combobox.List measureRowWidth>
                    <Combobox.Item value="wide" style={WIDE}>
                      Wide
                    </Combobox.Item>
                  </Combobox.List>
                </Combobox.Surface>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      )
    },
  },
]

/** The element its List writes `--row-width` on: the popup, or the List. */
const rowWidth = () =>
  document
    .querySelector<HTMLElement>('[style*="--row-width"]')
    ?.style.getPropertyValue('--row-width') ?? ''

describe('a kept-mounted popup opened again', () => {
  for (const { name, Menu } of MEMBERS) {
    it(`${name}: measures its rows’ width again`, async () => {
      render(<Menu />)
      const popup = await screen.findByTestId('popup')
      await waitFor(() => expect(rowWidth()).not.toBe(''))
      const width = rowWidth()

      act(() => setOpen(false))
      await waitFor(() => expect(popup).toHaveAttribute('data-closed'))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100))
      })

      act(() => setOpen(true))
      await waitFor(() => expect(popup).toHaveAttribute('data-open'))
      await waitFor(() => expect(rowWidth()).toBe(width))
    })
  }
})
