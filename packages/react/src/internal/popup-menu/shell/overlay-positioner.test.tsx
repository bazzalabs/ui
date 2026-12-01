import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import {
  OverlayRoot,
  type OverlayRootStore,
  useOverlayRoot,
} from './overlay-root.js'

// The portal's container and the positioner's registration, beside what
// the browser tests compare with Base UI's: jsdom places nothing, but
// portals and refs are the same.

let store: OverlayRootStore

function Read() {
  store = useOverlayRoot()
  return null
}

function KeptMounted() {
  return <div data-testid="kept">kept</div>
}

describe('OverlayPortal', () => {
  it('renders only while its root is mounted, or always kept mounted', () => {
    const view = render(
      <OverlayRoot>
        <OverlayPortal>
          <KeptMounted />
        </OverlayPortal>
      </OverlayRoot>,
    )
    expect(screen.queryByTestId('kept')).toBeNull()

    view.rerender(
      <OverlayRoot>
        <OverlayPortal keepMounted>
          <KeptMounted />
        </OverlayPortal>
      </OverlayRoot>,
    )
    const portal = screen.getByTestId('kept').parentElement
    expect(portal?.hasAttribute('data-layer-portal')).toBe(true)
    expect(portal?.id).not.toBe('')
    expect(portal?.parentElement).toBe(document.body)
  })

  it('waits for a container while it’s `null`, and moves to the one given', () => {
    function Page(props: { into: 'none' | 'first' | 'second' }) {
      const first = React.useRef<HTMLDivElement>(null)
      const second = React.useRef<HTMLDivElement>(null)
      return (
        <>
          <div ref={first} data-testid="first" />
          <div ref={second} data-testid="second" />
          <OverlayRoot defaultOpen>
            <OverlayPortal
              container={
                props.into === 'none'
                  ? null
                  : props.into === 'first'
                    ? first
                    : second
              }
            >
              <div data-testid="content">content</div>
            </OverlayPortal>
          </OverlayRoot>
        </>
      )
    }
    const view = render(<Page into="none" />)
    expect(screen.queryByTestId('content')).toBeNull()

    view.rerender(<Page into="first" />)
    expect(screen.getByTestId('content').parentElement?.parentElement).toBe(
      screen.getByTestId('first'),
    )

    view.rerender(<Page into="second" />)
    expect(screen.getByTestId('content').parentElement?.parentElement).toBe(
      screen.getByTestId('second'),
    )
  })
})

describe('OverlayPositioner', () => {
  it('provides its context around its element: a render function that renders children of its own keeps it, as Base UI’s positioner', () => {
    render(
      <OverlayRoot defaultOpen>
        <OverlayPositioner
          render={(props, state) => (
            <div {...props} data-testid="positioner">
              {/* Its own children, not the positioner's (Combobox's
                  input-embedded layout renders its own) */}
              <span data-testid="side">{state.side}</span>
              <OverlayArrow data-testid="arrow" />
            </div>
          )}
        >
          <span data-testid="replaced">replaced</span>
        </OverlayPositioner>
      </OverlayRoot>,
    )
    expect(screen.getByTestId('side').textContent).toBe('bottom')
    // The arrow reads its positioner's context
    expect(screen.getByTestId('arrow')).toHaveAttribute('data-side', 'bottom')
    expect(screen.queryByTestId('replaced')).toBeNull()
  })

  it('is its root’s positioner element while it’s on the page', () => {
    const view = render(
      <OverlayRoot defaultOpen>
        <Read />
        <OverlayPositioner data-testid="positioner">popup</OverlayPositioner>
      </OverlayRoot>,
    )
    expect(store.state.positionerElement).toBe(screen.getByTestId('positioner'))

    view.rerender(
      <OverlayRoot defaultOpen>
        <Read />
      </OverlayRoot>,
    )
    expect(store.state.positionerElement).toBeNull()
  })

  it('is unplaced from its first render, and placed once its root notes a trigger', async () => {
    render(
      <OverlayRoot defaultOpen>
        <Read />
        <button type="button" data-testid="trigger">
          trigger
        </button>
        <OverlayPositioner data-testid="positioner">popup</OverlayPositioner>
      </OverlayRoot>,
    )
    const positioner = screen.getByTestId('positioner')
    // Nothing to place it against yet: in view at the corner, unseen
    expect([
      positioner.style.position,
      positioner.style.opacity,
      positioner.style.transform,
    ]).toEqual(['fixed', '0', ''])

    act(() => store.setTriggerElement(screen.getByTestId('trigger')))
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    expect([
      positioner.style.position,
      positioner.style.opacity,
      positioner.style.transform,
    ]).toEqual(['absolute', '', 'translate(0px, 0px)'])
  })

  it('throws for an arrow outside a positioner', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      render(
        <OverlayRoot>
          <OverlayArrow />
        </OverlayRoot>,
      ),
    ).toThrow(/positioner/)
    error.mockRestore()
  })
})
