import { act, render, screen } from '@testing-library/react'
import type * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../../test/browser.js'
import { ContextMenu } from '../../../context-menu/index.js'
import { DropdownMenu } from '../../../dropdown-menu/index.js'

// An outside press a listener on its way stopped, before it reached its
// target, doesn't close a menu, as Base UI's dismissal decides each press
// on its target (Base UI 1.8.0, probed in Chromium: its Menu and Popover
// stay open for a stopped click, and a Menu closes on the `mousedown` of
// a press whose `pointerdown` was stopped).

let changes: string[] = []
const record = (open: boolean, details: { reason: string }) => {
  changes.push(`${open} ${details.reason}`)
}

afterEach(async () => {
  changes = []
  await resetBrowserPointer()
})

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

const frames = (count = 3) =>
  act(async () => {
    for (let index = 0; index < count; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

type Stop = 'click' | 'pointerdown' | 'pointerdown and mousedown'

/**
 * A row whose capture handlers stop the events `stop` names, as Ship's
 * sidebar stops its rows' clicks (and prevents them).
 */
function Row(props: { stop?: Stop | undefined; children?: React.ReactNode }) {
  const stopping =
    (...stops: Stop[]) =>
    (event: React.SyntheticEvent) => {
      if (!props.stop || !stops.includes(props.stop)) return
      if (event.type === 'click') event.preventDefault()
      event.stopPropagation()
    }
  return (
    <div
      data-testid="row"
      style={{ width: 300, height: 40 }}
      onClickCapture={stopping('click')}
      onPointerDownCapture={stopping(
        'pointerdown',
        'pointerdown and mousedown',
      )}
      onMouseDownCapture={stopping('pointerdown and mousedown')}
    >
      {props.children ?? 'row'}
    </div>
  )
}

function touchEvent(type: 'touchstart' | 'touchend', element: Element) {
  const rect = element.getBoundingClientRect()
  const point = new Touch({
    identifier: 1,
    target: element,
    clientX: rect.left + 5,
    clientY: rect.top + 5,
  })
  const held = type === 'touchstart' ? [point] : []
  return new TouchEvent(type, {
    bubbles: true,
    cancelable: true,
    touches: held,
    targetTouches: held,
    changedTouches: [point],
  })
}

const touchPointer = { pointerType: 'touch', bubbles: true, isPrimary: true }

/** A click no press made (`detail: 0`), as a script's or a lift's. */
const clickOn = (element: Element) =>
  act(() => {
    element.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
  })

describe('ContextMenu: an outside click stopped before its target', () => {
  function Menu(props: { stop?: Stop }) {
    return (
      <ContextMenu.Root onOpenChange={record}>
        <ContextMenu.Trigger>
          <Row stop={props.stop} />
        </ContextMenu.Trigger>
        <button
          type="button"
          data-testid="outside"
          style={{ position: 'fixed', top: 450, left: 20 }}
        >
          outside
        </button>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup data-testid="popup" style={{ width: 120 }}>
              <ContextMenu.Surface>
                <ContextMenu.List>
                  <ContextMenu.Item>A</ContextMenu.Item>
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  }

  /** A touch's press-and-hold on the row, which opens the menu. */
  async function holdRow() {
    const row = screen.getByTestId('row')
    act(() => {
      row.dispatchEvent(
        new PointerEvent('pointerdown', { ...touchPointer, button: 0 }),
      )
      row.dispatchEvent(touchEvent('touchstart', row))
    })
    await wait(600)
    expect(screen.queryByTestId('popup')).not.toBeNull()
    return row
  }

  /** The finger's lift: the touch ends, and the row's click. */
  async function lift(row: HTMLElement) {
    act(() => {
      row.dispatchEvent(new PointerEvent('pointerup', touchPointer))
      row.dispatchEvent(touchEvent('touchend', row))
    })
    await clickOn(row)
    await frames()
  }

  it('stays open after the lift whose click the row stopped', async () => {
    render(<Menu stop="click" />)
    const row = await holdRow()

    await lift(row)

    expect(screen.queryByTestId('popup')).not.toBeNull()
    expect(changes).toEqual(['true trigger-context-menu'])
  })

  it('closes after the lift whose click reaches the row', async () => {
    render(<Menu />)
    const row = await holdRow()

    await lift(row)

    expect(changes).toEqual([
      'true trigger-context-menu',
      'false outside-press',
    ])
  })

  it('closes on a press outside', async () => {
    render(<Menu stop="click" />)
    await holdRow()

    // On its cover, over the page
    await userEvent.click(screen.getByTestId('outside'), { force: true })
    await frames()

    expect(changes).toEqual([
      'true trigger-context-menu',
      'false outside-press',
    ])
  })
})

describe('DropdownMenu: an outside press stopped before its target', () => {
  function Menu(props: { stop?: Stop; modal?: boolean }) {
    return (
      <DropdownMenu.Root modal={props.modal ?? false} onOpenChange={record}>
        <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
        <div style={{ position: 'fixed', top: 300, left: 300 }}>
          <Row stop={props.stop}>
            <button type="button" data-testid="outside">
              outside
            </button>
            <span data-testid="text">text</span>
          </Row>
        </div>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>A</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  async function open() {
    await userEvent.click(screen.getByTestId('trigger'))
    await frames()
    expect(screen.queryByTestId('popup')).not.toBeNull()
    changes = []
  }

  for (const modal of [false, true]) {
    const kind = modal ? 'modal' : 'non-modal'

    it(`${kind}: stays open for a click the row stopped`, async () => {
      render(<Menu stop="click" modal={modal} />)
      await open()

      await clickOn(screen.getByTestId('outside'))
      await frames()

      expect(changes).toEqual([])
      expect(screen.queryByTestId('popup')).not.toBeNull()
    })

    it(`${kind}: closes for a click that reaches its target`, async () => {
      render(<Menu modal={modal} />)
      await open()

      await clickOn(screen.getByTestId('outside'))
      await frames()

      expect(changes).toEqual(['false outside-press'])
    })
  }

  it('closes on a press outside', async () => {
    render(<Menu stop="click" />)
    await open()

    await userEvent.click(screen.getByTestId('outside'))
    await frames()

    expect(changes).toEqual(['false outside-press'])
  })

  // On text, which takes no focus: no focus-out closes it first
  it('closes on the `mousedown` of a press whose `pointerdown` the row stopped', async () => {
    render(<Menu stop="pointerdown" />)
    await open()

    await userEvent.click(screen.getByTestId('text'))
    await frames()

    expect(changes).toEqual(['false outside-press'])
  })

  // Base UI's Menu closes as focus leaves (`focus-out`); the root reports a
  // focus-out an outside press caused as that press
  it('closes as focus leaves for a press the row stopped whole', async () => {
    render(<Menu stop="pointerdown and mousedown" />)
    await open()

    await userEvent.click(screen.getByTestId('outside'))
    await frames()

    expect(changes).toEqual(['false outside-press'])
    expect(document.activeElement).toBe(screen.getByTestId('outside'))
  })

  it('stays open for a press on text the row stopped whole', async () => {
    render(<Menu stop="pointerdown and mousedown" />)
    await open()

    await userEvent.click(screen.getByTestId('text'))
    await frames()

    expect(changes).toEqual([])
  })
})
