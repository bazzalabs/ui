import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import type { OutsidePressMode } from '@bazza-ui/menu-core'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { LayerContext, useLayer } from './use-layer.js'

// ============================================================================
// useLayer on the DOM, on a minimal popup (not a member), and the same
// scripts on Base UI's Popover, which the members run on today (UI-764)
// ============================================================================

/** What each popup was dismissed for: its name, the reason, the event's type. */
let log: Array<[string, string, string]> = []
beforeEach(() => {
  log = []
})

const sleep = (ms = 30) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

interface HarnessProps {
  name?: string
  outsidePress?: OutsidePressMode | false
  exempt?: () => Element | null
  /** Leaves `popupProps.onKeyDown` off the popup. */
  unfed?: boolean
  /** Stays open whatever it's asked. */
  keepOpen?: boolean
  /** Leaves `triggerProps` off the trigger (a submenu's row trigger). */
  rowTrigger?: boolean
  /** Renders an input that keeps focus outside the popup (a combobox's). */
  anchor?: boolean
  /** Renders the trigger in this container (a shadow root). */
  triggerContainer?: Element | ShadowRoot
  children?: React.ReactNode
}

/** A trigger and a portaled popup on `useLayer`, open from the start. */
function Harness(props: HarnessProps) {
  const { name = 'layer', children } = props
  const [open, setOpen] = React.useState(true)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const anchorRef = React.useRef<HTMLInputElement>(null)
  const { layer, popupProps, triggerProps, anchorProps } = useLayer({
    open,
    // The anchor is the popup's too, as a combobox registers its input
    contains: (target) =>
      !!(
        triggerRef.current?.contains(target) ||
        anchorRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ),
    getPopup: () => popupRef.current,
    getTrigger: () => triggerRef.current,
    isExempt: (target) => !!props.exempt?.()?.contains(target),
    outsidePress: props.outsidePress,
    // As the Base UI Popover these compare with (focus has tests of its own)
    initialFocus: false,
    finalFocus: false,
    onDismiss: (dismissal) => {
      log.push([name, dismissal.reason, dismissal.event.type])
      if (props.keepOpen) return 'canceled'
      setOpen(false)
      return 'applied'
    },
  })
  const { onKeyDown, ...claims } = popupProps
  const trigger = (
    <button
      type="button"
      ref={triggerRef}
      data-testid={`${name}-trigger`}
      onClick={() => setOpen((value) => !value)}
      {...(props.rowTrigger ? {} : triggerProps)}
    >
      {name}
    </button>
  )
  return (
    <>
      {props.triggerContainer
        ? createPortal(trigger, props.triggerContainer)
        : trigger}
      {props.anchor && (
        <input
          ref={anchorRef}
          aria-label="anchor"
          data-testid={`${name}-anchor`}
          {...anchorProps}
        />
      )}
      {open &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            data-testid={`${name}-popup`}
            {...claims}
            onKeyDown={props.unfed ? undefined : onKeyDown}
          >
            <LayerContext.Provider value={layer}>
              <button type="button" data-testid={`${name}-item`}>
                item
              </button>
              {children}
            </LayerContext.Provider>
          </div>,
          document.body,
        )}
    </>
  )
}

/** A non-modal Base UI Popover, open from the start, logging as `name`. */
function BasePopover(props: {
  name?: string
  /** Its trigger is an input that keeps focus (a combobox's). */
  inputTrigger?: boolean
  /** Starts closed, for a press on its trigger to open. */
  closed?: boolean
  children?: React.ReactNode
}) {
  const { name = 'base' } = props
  return (
    <Popover.Root
      defaultOpen={!props.closed}
      modal={false}
      onOpenChange={(open, details) => {
        if (!open) log.push([name, details.reason, details.event?.type ?? ''])
      }}
    >
      {props.inputTrigger ? (
        <Popover.Trigger
          nativeButton={false}
          render={<input aria-label="anchor" data-testid={`${name}-anchor`} />}
        />
      ) : (
        <Popover.Trigger data-testid={`${name}-trigger`}>
          {name}
        </Popover.Trigger>
      )}
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup
            data-testid={`${name}-popup`}
            initialFocus={false}
            finalFocus={false}
          >
            <button type="button" data-testid={`${name}-item`}>
              item
            </button>
            {props.children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** A focusable element on the page, outside every popup. */
function Outside() {
  return (
    <button
      type="button"
      data-testid="outside"
      style={{ position: 'fixed', top: 400, left: 200 }}
    >
      outside
    </button>
  )
}

const byId = (id: string) => screen.getByTestId(id)
const isOpen = (id: string) => screen.queryByTestId(id) !== null

function fire(target: Element, type: string, init: PointerEventInit = {}) {
  const Constructor = type.startsWith('pointer')
    ? PointerEvent
    : type.startsWith('key')
      ? KeyboardEvent
      : MouseEvent
  const event = new Constructor(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerType: 'mouse',
    detail: 1,
    ...init,
  })
  act(() => {
    target.dispatchEvent(event)
  })
  return event
}

describe('useLayer: an outside press', () => {
  it('dismisses as it starts (pointerdown), not for a press inside or on the trigger', async () => {
    render(
      <>
        <Outside />
        <Harness />
      </>,
    )
    await userEvent.click(byId('layer-item'))
    await userEvent.click(byId('layer-trigger'))
    // The trigger's own click toggles it: reopen
    if (!isOpen('layer-popup')) await userEvent.click(byId('layer-trigger'))
    expect(log).toEqual([])

    await userEvent.click(byId('outside'))
    expect(log).toEqual([['layer', 'outside-press', 'pointerdown']])
    expect(isOpen('layer-popup')).toBe(false)
  })

  // Its `pointerdown` never reaches its target: its `mousedown` decides, as
  // Base UI's "sloppy" press
  it('dismisses once, on its mousedown, for a press whose pointerdown an ancestor stops on its way', async () => {
    render(
      <>
        <div
          data-testid="blocker"
          ref={(node) =>
            node?.addEventListener('pointerdown', (e) => e.stopPropagation(), {
              capture: true,
            })
          }
        >
          <Outside />
        </div>
        <Harness keepOpen />
      </>,
    )
    await userEvent.click(byId('outside'))
    await sleep()

    expect(log).toEqual([['layer', 'outside-press', 'mousedown']])
  })

  it('takes a press on content the popup portals out (React claims it), or on an exempt element, as inside', async () => {
    function Portaled() {
      return createPortal(
        <button type="button" data-testid="portaled">
          portaled
        </button>,
        document.body,
      )
    }
    render(
      <>
        <Outside />
        <Harness exempt={() => byId('outside')}>
          <Portaled />
        </Harness>
      </>,
    )
    await userEvent.click(byId('portaled'))
    await userEvent.click(byId('outside'))
    await sleep()

    expect(log).toEqual([])
  })
})

describe('useLayer: an outside press (click)', () => {
  it('dismisses with the click, not for a press from inside released outside, nor one on an element put on the page while open', async () => {
    render(
      <>
        <Outside />
        <Harness outsidePress="click" />
      </>,
    )
    const item = byId('layer-item')
    const outside = byId('outside')
    fire(item, 'pointerdown')
    fire(outside, 'pointerup')
    fire(document.body, 'click')
    const injected = document.createElement('button')
    injected.style.cssText = 'position: fixed; top: 500px; left: 20px'
    document.body.append(injected)
    await userEvent.click(injected)
    injected.remove()
    expect(log).toEqual([])

    await userEvent.click(outside)
    expect(log).toEqual([['layer', 'outside-press', 'click']])
  })

  it('ignores a press on a scrollbar', async () => {
    // Headless Chromium hides scrollbars: a border stands where the
    // scrollbar would be, outside the element's client box, as a press on
    // the scrollbar lands
    render(
      <>
        <div
          data-testid="scroller"
          style={{
            width: 100,
            height: 100,
            overflow: 'scroll',
            borderRight: '12px solid',
          }}
        >
          <div style={{ height: 400 }} />
        </div>
        <Harness outsidePress="click" />
      </>,
    )
    const scroller = byId('scroller')
    const rect = scroller.getBoundingClientRect()
    const onScrollbar = { clientX: rect.right - 4, clientY: rect.top + 20 }
    fire(scroller, 'pointerdown', onScrollbar)
    fire(scroller, 'click', onScrollbar)
    await sleep()
    expect(log).toEqual([])

    const onContent = { clientX: rect.left + 10, clientY: rect.top + 20 }
    fire(scroller, 'pointerdown', onContent)
    fire(scroller, 'click', onContent)
    await sleep()
    expect(log).toEqual([['layer', 'outside-press', 'click']])
  })
})

describe('useLayer: Escape', () => {
  it('dismisses the topmost layer, the nested one, then its parent', async () => {
    render(
      <Harness name="parent">
        <Harness name="child" />
      </Harness>,
    )
    byId('child-item').focus()
    await userEvent.keyboard('{Escape}')
    expect(log).toEqual([['child', 'escape-key', 'keydown']])

    // Focus fell to the page: the page's report reaches the parent
    await userEvent.keyboard('{Escape}')
    expect(log.at(-1)).toEqual(['parent', 'escape-key', 'keydown'])
  })

  it("doesn't dismiss while composing", async () => {
    render(<Harness />)
    fire(byId('layer-item'), 'keydown', {
      key: 'Escape',
      isComposing: true,
    } as KeyboardEventInit)
    await sleep()

    expect(log).toEqual([])
  })

  it('stops the key there: a Base UI Dialog the popup is in stays open', async () => {
    const onDialogChange = vi.fn()
    render(
      <Dialog.Root defaultOpen onOpenChange={onDialogChange}>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="dialog"
            style={{ position: 'fixed', top: 40, left: 40, zIndex: 1 }}
          >
            <Harness />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>,
    )
    byId('layer-item').focus()
    await userEvent.keyboard('{Escape}')
    await sleep()

    expect(log).toEqual([['layer', 'escape-key', 'keydown']])
    expect(onDialogChange).not.toHaveBeenCalled()
    expect(isOpen('dialog')).toBe(true)
  })

  it('leaves an Escape a Base UI Popover inside it closes on to that popover', async () => {
    render(
      <Harness>
        <BasePopover />
      </Harness>,
    )
    byId('base-item').focus()
    await userEvent.keyboard('{Escape}')
    await sleep()

    expect(log).toEqual([['base', 'escape-key', 'keydown']])
    expect(isOpen('layer-popup')).toBe(true)
  })

  // One the layer leaves alone anyway (prevented before it reaches the page,
  // as a SuggestionMenu host's keymap does, or an IME's) isn't missed. First:
  // Base UI's `warn` says a message once, so after the test below warned
  // this one couldn't tell
  it('doesn’t warn of an Escape a handler already prevented', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<Harness unfed />)
    const item = byId('layer-item')
    item.addEventListener('keydown', (event) => event.preventDefault())
    item.focus()
    await userEvent.keyboard('{Escape}')

    expect(warning).not.toHaveBeenCalledWith(
      expect.stringContaining('reached the page before its layer'),
    )
    warning.mockRestore()
  })

  it('warns in development of an Escape from the popup its onKeyDown didn’t feed', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<Harness unfed />)
    byId('layer-item').focus()
    await userEvent.keyboard('{Escape}')

    expect(log).toEqual([['layer', 'escape-key', 'keydown']])
    expect(warning).toHaveBeenCalledWith(
      expect.stringContaining('reached the page before its layer'),
    )
    warning.mockRestore()
  })

  // A script's Escape at the page itself, outside every element: the
  // development check of where it came from passes it by, and it dismisses
  // the topmost layer as any Escape reaching the page does
  it.each([
    ['window', () => window],
    ['document', () => document],
  ] as const)('dismisses for an Escape dispatched at the %s, throwing nothing', async (_, at) => {
    const errors: unknown[] = []
    const onError = (event: ErrorEvent) => {
      errors.push(event.error)
      event.preventDefault()
    }
    window.addEventListener('error', onError)
    try {
      render(<Harness />)
      act(() => {
        at().dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
          }),
        )
      })
      await sleep()
    } finally {
      window.removeEventListener('error', onError)
    }

    expect(errors).toEqual([])
    expect(log).toEqual([['layer', 'escape-key', 'keydown']])
    expect(isOpen('layer-popup')).toBe(false)
  })
})

describe('useLayer: focus-out', () => {
  it('stays open as a script moves focus from the popup outside; dismisses as focus leaves its trigger', async () => {
    render(
      <>
        <Outside />
        <Harness />
      </>,
    )
    byId('layer-item').focus()
    act(() => byId('outside').focus())
    await sleep()
    expect(log).toEqual([])

    byId('layer-trigger').focus()
    act(() => byId('outside').focus())
    await sleep()
    expect(log).toEqual([['layer', 'focus-out', 'focusout']])
  })

  it('dismisses as a press outside moves focus from the popup, with presses off', async () => {
    render(
      <>
        <Outside />
        <Harness outsidePress={false} />
      </>,
    )
    byId('layer-item').focus()
    await userEvent.click(byId('outside'))

    expect(log).toEqual([['layer', 'focus-out', 'focusout']])
  })
})

describe('Escape inside a Base UI Dialog, with focus outside the topmost popup', () => {
  function InDialog(props: { children: React.ReactNode }) {
    return (
      <Dialog.Root
        defaultOpen
        onOpenChange={(open, details) => {
          if (!open)
            log.push(['dialog', details.reason, details.event?.type ?? ''])
        }}
      >
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="dialog"
            style={{ position: 'fixed', top: 40, left: 40, zIndex: 1 }}
          >
            {props.children}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }

  // Each case: Base UI's scene, the layer's, the element focused, which
  // popup closes, and the presses that open Base UI's (a popover open from
  // the start inside a Dialog closes as the Dialog takes focus)
  const cases: Array<
    [string, React.ReactNode, React.ReactNode, string, string, string[]?]
  > = [
    [
      'on the trigger',
      <BasePopover key="base" closed />,
      <Harness key="layer" />,
      'trigger',
      'outer',
      ['base-trigger'],
    ],
    [
      'in an anchor input outside the popup',
      <BasePopover key="base" inputTrigger closed />,
      <Harness key="layer" anchor />,
      'anchor',
      'outer',
      ['base-anchor'],
    ],
    [
      'on a nested popup’s trigger, inside its parent’s popup',
      <BasePopover key="base" name="outer" closed>
        <BasePopover name="inner" closed />
      </BasePopover>,
      <Harness key="layer" name="outer">
        <Harness name="inner" rowTrigger />
      </Harness>,
      'inner-trigger',
      'inner',
      ['outer-trigger', 'inner-trigger'],
    ],
  ]

  for (const [
    name,
    baseScene,
    layerScene,
    focus,
    closes,
    presses = [],
  ] of cases) {
    it(`closes only the topmost popup, focus ${name}`, async () => {
      const focusIn = (popup: string) =>
        byId(focus.includes('-') ? focus : `${popup}-${focus}`).focus()

      // The Dialog moves focus into itself as it opens: focus after that
      const base = render(<InDialog>{baseScene}</InDialog>)
      await sleep(60)
      for (const press of presses) await userEvent.click(byId(press))
      focusIn(closes === 'inner' ? 'inner' : 'base')
      await userEvent.keyboard('{Escape}')
      await sleep(60)
      const baseClosed = closes === 'inner' ? 'inner' : 'base'
      expect(log).toEqual([[baseClosed, 'escape-key', 'keydown']])
      base.unmount()

      log = []
      render(<InDialog>{layerScene}</InDialog>)
      await sleep(60)
      focusIn(closes === 'inner' ? 'inner' : 'layer')
      await userEvent.keyboard('{Escape}')
      await sleep(60)
      expect(log).toEqual([
        [closes === 'inner' ? 'inner' : 'layer', 'escape-key', 'keydown'],
      ])
      expect(isOpen('dialog')).toBe(true)
    })
  }
})

describe('useLayer in a shadow root', () => {
  it('takes a press on a trigger inside an open shadow root as inside', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadow = host.attachShadow({ mode: 'open' })
    render(<Harness triggerContainer={shadow} />)
    const trigger = shadow.querySelector('[data-testid="layer-trigger"]')
    expect(trigger).not.toBeNull()

    fire(trigger as Element, 'pointerdown')
    await sleep()

    expect(log).toEqual([])
    host.remove()
  })

  it('dismisses as focus leaves the trigger for an element in the same shadow root', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const sibling = document.createElement('button')
    shadow.append(sibling)
    render(<Harness triggerContainer={shadow} />)
    const trigger = shadow.querySelector<HTMLElement>(
      '[data-testid="layer-trigger"]',
    )

    // The document hears nothing: both ends are the host there
    trigger?.focus()
    act(() => sibling.focus())
    await sleep()

    expect(log).toEqual([['layer', 'focus-out', 'focusout']])
    host.remove()
  })
})

// ----------------------------------------------------------------------------
// The same scripts on Base UI's Popover (non-modal, a mouse's outside press
// on its click) and on the layer in click mode
// ----------------------------------------------------------------------------

describe('the layer against Base UI’s Popover', () => {
  afterEach(() => {
    document.querySelectorAll('[data-injected]').forEach((node) => {
      node.remove()
    })
  })

  // Each script, run on a popup (`base` or `layer`), and what Base UI's
  // Popover reports for it
  const scripts: Array<
    [string, (popup: string) => Promise<void>, Array<[string, string]>]
  > = [
    [
      'a click outside',
      async () => userEvent.click(byId('outside')),
      [['outside-press', 'click']],
    ],
    [
      'a press from inside released outside',
      async (popup) => {
        fire(byId(`${popup}-item`), 'pointerdown')
        fire(byId('outside'), 'pointerup')
        fire(document.body, 'click')
      },
      [],
    ],
    [
      'a click on an element put on the page while open',
      async () => {
        const injected = document.createElement('button')
        injected.dataset.injected = ''
        injected.style.cssText = 'position: fixed; top: 500px; left: 20px'
        document.body.append(injected)
        await userEvent.click(injected)
      },
      [],
    ],
    [
      'Escape in the popup',
      async (popup) => {
        byId(`${popup}-item`).focus()
        await userEvent.keyboard('{Escape}')
      },
      [['escape-key', 'keydown']],
    ],
    [
      'a script moving focus from the popup outside',
      async (popup) => {
        byId(`${popup}-item`).focus()
        act(() => byId('outside').focus())
      },
      [],
    ],
    [
      'focus leaving the trigger for outside',
      async (popup) => {
        byId(`${popup}-trigger`).focus()
        act(() => byId('outside').focus())
      },
      [['focus-out', 'focusout']],
    ],
  ]

  for (const [name, script, expected] of scripts) {
    it(name, async () => {
      const base = render(
        <>
          <Outside />
          <BasePopover />
        </>,
      )
      await script('base')
      await sleep(60)
      const baseLog = log.map(([, reason, type]) => [reason, type])
      expect(baseLog).toEqual(expected)
      base.unmount()

      log = []
      render(
        <>
          <Outside />
          <Harness outsidePress="click" />
        </>,
      )
      await script('layer')
      await sleep(60)

      expect(log.map(([, reason, type]) => [reason, type])).toEqual(baseLog)
    })
  }
})
