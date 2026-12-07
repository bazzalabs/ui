import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Combobox } from '../../../../combobox/index.js'

describe('Popup focus', () => {
  it('keeps focus on the Combobox input when the popup opens', async () => {
    const user = userEvent.setup()
    render(
      <Combobox.Root>
        <Combobox.Input aria-label="Fruit" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Surface>
                <Combobox.List>
                  <Combobox.Item value="apple">Apple</Combobox.Item>
                </Combobox.List>
              </Combobox.Surface>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>,
    )

    const input = screen.getByRole('combobox', { name: 'Fruit' })
    await user.click(input)
    await user.keyboard('{ArrowDown}')

    await screen.findByRole('option', { name: 'Apple' })
    // Give Base UI's focus manager a chance to move focus if it were going to.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(input).toHaveFocus()
  })
})
