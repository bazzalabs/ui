import { Button } from '@base-ui/react/button'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CommandMenu } from '../index.js'

describe('CommandMenu.Trigger', () => {
  describe('a rendered Base UI Button', () => {
    it('keeps its own aria-disabled while the trigger is enabled', () => {
      render(
        <CommandMenu.Root>
          <CommandMenu.Trigger
            data-testid="trigger"
            render={<Button disabled focusableWhenDisabled />}
          >
            Open commands
          </CommandMenu.Trigger>
        </CommandMenu.Root>,
      )

      const trigger = screen.getByTestId('trigger')
      expect(trigger).toHaveAttribute('aria-disabled', 'true')
      expect(trigger).not.toHaveAttribute('disabled')
    })

    it('gets aria-disabled from a disabled trigger', () => {
      render(
        <CommandMenu.Root>
          <CommandMenu.Trigger
            data-testid="trigger"
            disabled
            render={<Button focusableWhenDisabled />}
          >
            Open commands
          </CommandMenu.Trigger>
        </CommandMenu.Root>,
      )

      const trigger = screen.getByTestId('trigger')
      expect(trigger).toHaveAttribute('aria-disabled', 'true')
      expect(trigger).not.toHaveAttribute('disabled')
    })
  })

  it('gives another element aria-disabled while disabled', () => {
    render(
      <CommandMenu.Root>
        <CommandMenu.Trigger
          data-testid="trigger"
          disabled
          nativeButton={false}
          render={<div />}
        >
          Open commands
        </CommandMenu.Trigger>
      </CommandMenu.Root>,
    )

    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('aria-disabled', 'true')
    expect(trigger).toHaveAttribute('tabindex', '-1')
  })
})
