import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useMenuRoot } from './menu-root.js'

// An inline root is open for good: it listens for no outside press, so a
// press on the page asks nothing of it (no exempt elements, no timeouts)

describe('an inline menu root', () => {
  it('is open for good, with no exempt elements and no consumer to hear a close', () => {
    const onOpenChange = vi.fn()
    const getDismissExemptElements = vi.fn(() => [])
    let closeAll: (() => void) | undefined
    let isOpen: (() => boolean) | undefined
    function Inline() {
      const root = useMenuRoot({
        inline: true,
        open: false,
        onOpenChange,
        getDismissExemptElements,
      })
      closeAll = () => root.closeAll()
      isOpen = () => root.store.select('open')
      return null
    }
    render(<Inline />)
    expect(isOpen?.()).toBe(true)
    closeAll?.()
    fireEvent.pointerDown(document.body)
    expect(isOpen?.()).toBe(true)
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(getDismissExemptElements).not.toHaveBeenCalled()
  })
})
