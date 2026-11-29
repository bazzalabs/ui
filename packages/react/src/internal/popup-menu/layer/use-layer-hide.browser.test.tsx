import { Dialog } from '@base-ui/react/dialog'
import { type LayerModal, modalSettings } from '@bazza-ui/menu-core'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { hiddenElements } from './test-helpers.js'
import { useLayer } from './use-layer.js'

// ============================================================================
// `aria-hidden` outside an open dialog on useLayer (UI-770), by the dialog
// kind's `modal` (`modalSettings`), against Base UI's Dialog for the same
// scripts
// ============================================================================

const sleep = (ms = 250) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

/**
 * A dialog on `useLayer`, opened by its trigger, in a portal container of
 * its own as Base UI's: its backdrop, its guards and its popup.
 */
function Harness(props: { modal: LayerModal }) {
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const {
    popupProps,
    triggerProps,
    focusGuards,
    backdropProps,
    onExitComplete,
  } = useLayer({
    ...modalSettings('dialog', props.modal),
    open,
    openType: 'mouse',
    contains: (target) =>
      !!(
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ),
    getPopup: () => popupRef.current,
    getTrigger: () => triggerRef.current,
    onDismiss: () => {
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
        onClick={() => setOpen(true)}
      >
        trigger
      </button>
      {open &&
        createPortal(
          <div data-layer-portal="">
            {backdropProps && <div {...backdropProps} />}
            {focusGuards && <span {...focusGuards.start} />}
            <div
              ref={popupRef}
              role="dialog"
              tabIndex={-1}
              data-testid="layer-popup"
              {...popupProps}
            >
              <button type="button">inside</button>
            </div>
            {focusGuards && <span {...focusGuards.end} />}
          </div>,
          document.body,
        )}
    </>
  )
}

function BaseDialog(props: { modal: LayerModal }) {
  return (
    <Dialog.Root modal={props.modal}>
      <Dialog.Trigger data-testid="base-trigger">trigger</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup data-testid="base-popup">
          <button type="button">inside</button>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const popupOpen = () =>
  document.querySelector('[data-testid$="-popup"]') !== null

/**
 * Opens `dialog` on a page holding a button before it, a live region and an
 * element after it, closes it with Escape, and returns what was hidden at
 * each step (the guards aside: they're hidden on their own, and a dialog
 * that isn't modal renders four of Base UI's, two of the layer's).
 */
async function outcome(dialog: React.ReactNode) {
  const view = render(
    <div data-testid="app">
      <button type="button" data-testid="before">
        before
      </button>
      {dialog}
      <div aria-live="polite" data-testid="live" />
      <div data-testid="after">after</div>
    </div>,
  )
  await userEvent.click(screen.getByText('trigger'))
  await sleep()
  const open = {
    open: popupOpen(),
    hidden: hiddenElements(document, { guards: false }),
  }
  await userEvent.keyboard('{Escape}')
  await sleep()
  const closed = {
    open: popupOpen(),
    hidden: hiddenElements(document, { guards: false }),
  }
  view.unmount()
  view.container.remove()
  return [open, closed]
}

describe('aria-hidden: the dialog kind against Base UI’s Dialog', () => {
  const CLOSED = { open: false, hidden: [] }
  for (const [name, modal, hidden] of [
    [
      'modal: the page’s elements deep in it (not its live region), its trigger, the backdrop; none once closed',
      true,
      ['after', 'backdrop', 'before', 'trigger'],
    ],
    [
      "modal='trap-focus': the page’s elements and its trigger (no backdrop); none once closed",
      'trap-focus',
      ['after', 'before', 'trigger'],
    ],
    ['modal={false}: none', false, []],
  ] as const) {
    it(name, async () => {
      const expected = [{ open: true, hidden }, CLOSED]
      expect(await outcome(<BaseDialog modal={modal} />)).toEqual(expected)
      expect(await outcome(<Harness modal={modal} />)).toEqual(expected)
    })
  }
})

describe('aria-hidden and what was there, against Base UI’s Dialog', () => {
  it('leaves an element hidden before hidden, and doesn’t put back an `aria-hidden="false"`', async () => {
    const run = async (dialog: React.ReactNode) => {
      const view = render(
        <div data-testid="app">
          {dialog}
          <div aria-hidden="true" data-testid="hidden-before" />
          <div aria-hidden="false" data-testid="shown-before" />
          {/* So the walk goes into the page, reaching them one by one */}
          <div aria-live="polite" />
        </div>,
      )
      const values = () => ({
        hidden: screen.getByTestId('hidden-before').getAttribute('aria-hidden'),
        shown: screen.getByTestId('shown-before').getAttribute('aria-hidden'),
      })
      await userEvent.click(screen.getByText('trigger'))
      await sleep()
      const open = values()
      await userEvent.keyboard('{Escape}')
      await sleep()
      const closed = values()
      view.unmount()
      view.container.remove()
      return { open, closed }
    }
    const expected = {
      open: { hidden: 'true', shown: 'true' },
      closed: { hidden: 'true', shown: null },
    }

    expect(await run(<BaseDialog modal />)).toEqual(expected)
    expect(await run(<Harness modal />)).toEqual(expected)
  })
})
