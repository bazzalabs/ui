import { Popover } from '@base-ui/react/popover'
import { modalSettings } from '@bazza-ui/menu-core'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { OverlayPopup } from '../shell/overlay-popup.js'
import { OverlayPortal } from '../shell/overlay-portal.js'
import { OverlayPositioner } from '../shell/overlay-positioner.js'
import { OverlayRoot } from '../shell/overlay-root.js'
import { OverlayTrigger } from '../shell/overlay-trigger.js'
import { useLayer } from './use-layer.js'

// ============================================================================
// A popup that lands in another document (UI-781, decision 4): portaled
// into an iframe a commit after it opens, its layer follows it there (its
// listeners, its stack, the page it moves focus on), as Base UI's
// listeners follow their popup's document. Against Base UI's Popover
// portaled into the same iframe a commit late, Base UI's result first.
// ============================================================================

let frame: HTMLIFrameElement
let frameDocument: Document
/** Each close asked for, by its reason. */
const closes: string[] = []

beforeEach(() => {
  frame = document.body.appendChild(document.createElement('iframe'))
  frameDocument = frame.contentDocument as Document
  frameDocument.body.innerHTML =
    '<button type="button" data-testid="frame-outside">in the frame</button>'
})

afterEach(() => {
  frame.remove()
})

/** Its container: the iframe's body, a commit after it opens. */
function useLateFrameBody(open: boolean) {
  const [body, setBody] = React.useState<HTMLElement | null>(null)
  React.useLayoutEffect(() => {
    setBody(open ? frameDocument.body : null)
  }, [open])
  return body
}

/** Base UI's popover, portaled into the iframe once its container's there. */
function BasePopover() {
  const [open, setOpen] = React.useState(false)
  const body = useLateFrameBody(open)
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        if (!next) closes.push(details.reason)
        setOpen(next)
      }}
    >
      <Popover.Trigger data-testid="base-trigger">trigger</Popover.Trigger>
      <Popover.Portal container={body}>
        <Popover.Positioner>
          <Popover.Popup data-testid="base-popup">
            <button type="button">first</button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * A popup on `useLayer`, opened as its trigger's pressed, before its popup
 * is on the page: portaled into the iframe a commit later.
 */
function LayerPopover() {
  const [open, setOpen] = React.useState(false)
  const body = useLateFrameBody(open)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const { popupProps, triggerProps, focusGuards, onExitComplete } = useLayer({
    ...modalSettings('popover', false),
    // A mouse's press on its click, as Base UI's popover takes it (and our
    // root does)
    outsidePress: 'click',
    open,
    openType: 'mouse',
    contains: (target) =>
      !!(
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ),
    getPopup: () => popupRef.current,
    getTrigger: () => triggerRef.current,
    onDismiss: (dismissal) => {
      closes.push(dismissal.reason)
      setOpen(false)
      return 'applied'
    },
  })
  React.useLayoutEffect(() => {
    if (!open) onExitComplete()
  }, [open, onExitComplete])
  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        data-testid="layer-trigger"
        {...triggerProps}
        onClick={() => setOpen(!open)}
      >
        trigger
      </button>
      {open &&
        body &&
        createPortal(
          <div data-layer-portal="">
            {focusGuards && <span {...focusGuards.start} />}
            <div
              ref={popupRef}
              role="dialog"
              tabIndex={-1}
              data-testid="layer-popup"
              {...popupProps}
            >
              <button type="button">first</button>
            </div>
            {focusGuards && <span {...focusGuards.end} />}
          </div>,
          body,
        )}
    </>
  )
}

/** Ours: our own popover, its portal's container the iframe's body, late. */
function OurPopover() {
  const [open, setOpen] = React.useState(false)
  const body = useLateFrameBody(open)
  return (
    <OverlayRoot
      open={open}
      onOpenChange={(next, details) => {
        if (!next) closes.push(details.reason)
        setOpen(next)
      }}
    >
      <OverlayTrigger data-testid="layer-trigger">trigger</OverlayTrigger>
      <OverlayPortal container={body}>
        <OverlayPositioner>
          <OverlayPopup data-testid="layer-popup">
            <button type="button">first</button>
          </OverlayPopup>
        </OverlayPositioner>
      </OverlayPortal>
    </OverlayRoot>
  )
}

const settle = () =>
  act(async () => {
    for (let index = 0; index < 3; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

/** Where focus is: on the page, or in the iframe. */
function focused(): string {
  const active =
    document.activeElement === frame
      ? frameDocument.activeElement
      : document.activeElement
  if (!active || active === document.body) return 'page'
  if (active === frameDocument.body) return 'frame'
  const id = active.getAttribute('data-testid')
  return id ? id.replace(/(base|layer)-/, '') : (active.textContent ?? '')
}

const popupOpen = () =>
  frameDocument.querySelector(
    '[data-testid="base-popup"], [data-testid="layer-popup"]',
  ) !== null

/** A mouse's whole press on `element`, as the browser dispatches it. */
function press(element: Element) {
  const View = element.ownerDocument.defaultView as Window & typeof globalThis
  const mouse = { bubbles: true, cancelable: true, button: 0 }
  const pointer = { ...mouse, pointerType: 'mouse', isPrimary: true }
  element.dispatchEvent(new View.PointerEvent('pointerdown', pointer))
  element.dispatchEvent(new View.MouseEvent('mousedown', mouse))
  ;(element as HTMLElement).focus()
  element.dispatchEvent(new View.PointerEvent('pointerup', pointer))
  element.dispatchEvent(new View.MouseEvent('mouseup', mouse))
  element.dispatchEvent(
    new View.PointerEvent('click', { ...pointer, detail: 1 }),
  )
}

const openPopup = async () => {
  await userEvent.click(screen.getByText('trigger'))
  await settle()
}

/** The same steps for each popover: what's open, and where focus is. */
async function run(popover: React.ReactNode) {
  closes.length = 0
  const view = render(popover)
  const samples: Array<{
    step: string
    open: boolean
    focus: string
    firstInOrder: string | null
  }> = []
  const sample = (step: string) =>
    samples.push({
      step,
      open: popupOpen(),
      focus: focused(),
      // Out of Tab's order (`-1`) while focus is outside it
      firstInOrder:
        frameDocument
          .querySelector('[data-testid$="-popup"] button')
          ?.getAttribute('tabindex') ?? null,
    })

  await openPopup()
  sample('opened')
  // A press inside the popup, in the iframe: inside it
  await act(() =>
    press(
      frameDocument.querySelector('[data-testid$="-popup"] button') as Element,
    ),
  )
  await settle()
  sample('pressed inside')
  // A mouse's press in the iframe, outside the popup, dispatched there:
  // focus leaves the popup for it
  await act(() =>
    press(
      frameDocument.querySelector('[data-testid="frame-outside"]') as Element,
    ),
  )
  await settle()
  sample('pressed in the frame')

  await openPopup()
  sample('opened again')
  // Focus moved by a script to the iframe's button, outside the popup: no
  // close, and the popup out of Tab's order; then back in by a script
  const frameButton = (selector: string) =>
    frameDocument.querySelector(selector) as HTMLElement
  await act(() => frameButton('[data-testid="frame-outside"]').focus())
  await settle()
  sample('focus moved out by a script')
  await act(() => frameButton('[data-testid$="-popup"] button').focus())
  await settle()
  sample('focus moved back in')
  // Shift+Tab out of its start, back to the trigger on the page
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
  await settle()
  sample('Shift+Tab')
  // Escape with focus in the iframe, off the popup (its body)
  await act(() => {
    ;(frameDocument.activeElement as HTMLElement | null)?.blur()
  })
  await act(() => {
    frameDocument.body.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  await settle()
  sample('Escape in the frame')

  view.unmount()
  view.container.remove()
  await settle()
  return { samples, closes: [...closes] }
}

describe('a popup portaled into an iframe a commit after it opens', () => {
  it('moves focus into it there, and closes for a press and an Escape in the iframe, as Base UI’s', async () => {
    const base = await run(<BasePopover />)
    expect(base.samples).toMatchObject([
      { step: 'opened', open: true, focus: 'first' },
      { step: 'pressed inside', open: true, focus: 'first' },
      { step: 'pressed in the frame', open: false },
      { step: 'opened again', open: true, focus: 'first' },
      {
        step: 'focus moved out by a script',
        open: true,
        focus: 'frame-outside',
        firstInOrder: '-1',
      },
      { step: 'focus moved back in', open: true, firstInOrder: null },
      // Across documents, a focus move tells nothing of where it went
      // (no `relatedTarget`): the popup's content stays in Tab's order
      { step: 'Shift+Tab', open: true, focus: 'trigger', firstInOrder: null },
      { step: 'Escape in the frame', open: false },
    ])
    // The press in the iframe: Base UI asks twice there (its outside press
    // on the click, and its focus manager's focus-out as the press moved
    // focus); one close, then Escape's
    expect(base.closes).toEqual(['outside-press', 'focus-out', 'escape-key'])

    // Ours ask once for the press, its focus-out (with the press), as Base
    // UI's popup on the page does
    for (const ours of [
      // On `useLayer`, opened before its popup was there
      await run(<LayerPopover />),
      // Our own popover, its layer opening once its popup's there
      await run(<OurPopover />),
    ]) {
      expect(ours.samples).toEqual(base.samples)
      expect(ours.closes).toEqual(['focus-out', 'escape-key'])
    }
  })
})
