import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { usePopupMenuRoot } from '../hooks/use-popup-menu-root.js'
import { useMenuRoot } from './menu-root.js'

// An inline root is open for good: it listens for no outside press, so a
// press on the page asks nothing of it (no exempt elements, no timeouts)

function Root(props: {
  inline: boolean
  getDismissExemptElements: () => Element[]
}) {
  usePopupMenuRoot({
    defaultOpen: true,
    closeOnOutsidePress: 'pointerdown',
    ...props,
  })
  return null
}

describe('an inline menu root', () => {
  it('listens for no outside press', () => {
    const getDismissExemptElements = vi.fn(() => [])
    render(<Root inline getDismissExemptElements={getDismissExemptElements} />)
    fireEvent.pointerDown(document.body)
    expect(getDismissExemptElements).not.toHaveBeenCalled()
  })

  it('a popup root still does', () => {
    const getDismissExemptElements = vi.fn(() => [])
    render(
      <Root
        inline={false}
        getDismissExemptElements={getDismissExemptElements}
      />,
    )
    fireEvent.pointerDown(document.body)
    expect(getDismissExemptElements).toHaveBeenCalled()
  })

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
