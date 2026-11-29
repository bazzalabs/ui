import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import type {
  LayerCloseCause,
  LayerFinalFocus,
  LayerInitialFocus,
  LayerOpenType,
  OutsidePressMode,
} from '@bazza-ui/menu-core'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { domLayerEnvironment } from './dom-environment.js'
import { useLayer } from './use-layer.js'

// ============================================================================
// Focus in useLayer (UI-765), on a minimal popup, against Base UI's Popover
// and Dialog for the same scripts: where focus goes as it opens, and where
// it returns once it closes
// ============================================================================

const sleep = (ms = 60) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

const byId = (id: string) => screen.getByTestId(id)

/** What has focus, named without its popup's name (`base-`, `layer-`). */
function focused() {
  const id = document.activeElement?.getAttribute('data-testid')
  return id?.replace(/^(base|layer)-/, '') ?? document.activeElement?.tagName
}

// Each `focus()` on the trigger, with whether it asked for a focus ring
let ringRequests: boolean[] = []
beforeEach(() => {
  ringRequests = []
  const focus = HTMLElement.prototype.focus
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
    this: HTMLElement,
    options?: FocusOptions & { focusVisible?: boolean },
  ) {
    if (this.textContent === 'trigger')
      ringRequests.push(!!options?.focusVisible)
    return focus.call(this, options)
  })
})
afterEach(() => {
  vi.restoreAllMocks()
})

type Content = 'plain' | 'hidden' | 'late'

interface Focus {
  initialFocus?: 'first' | 'none' | 'named' | 'popup'
  finalFocus?: 'default' | 'none' | 'named'
  content?: Content
  hover?: boolean
}

/** The page around each popup. */
function Page(props: { children: React.ReactNode }) {
  return (
    <>
      <input aria-label="field" data-testid="field" />
      <div data-testid="blank" style={{ height: 40 }}>
        blank
      </div>
      <button type="button" data-testid="opener">
        opener
      </button>
      {props.children}
      <button type="button" data-testid="named">
        named
      </button>
    </>
  )
}

const named = () => document.querySelector<HTMLElement>('[data-testid="named"]')

/** A row that becomes tabbable as a layout effect sets its state. */
function LateRow(props: { name: string }) {
  const [tabIndex, setTabIndex] = React.useState(-1)
  React.useLayoutEffect(() => setTabIndex(0), [])
  return (
    <div
      role="option"
      aria-selected
      tabIndex={tabIndex}
      data-testid={`${props.name}-late`}
    >
      late
    </div>
  )
}

/** The popup's content, the same in both. */
function Content(props: {
  name: string
  content?: Content
  onEnter?: (event: React.KeyboardEvent) => void
}) {
  const { name } = props
  return (
    <>
      {props.content === 'hidden' && (
        <>
          <button type="button" style={{ display: 'none' }}>
            none
          </button>
          <button type="button" style={{ visibility: 'hidden' }}>
            hidden
          </button>
          <fieldset disabled>
            <button type="button">disabled</button>
          </fieldset>
        </>
      )}
      {props.content === 'late' ? (
        <LateRow name={name} />
      ) : (
        <>
          <button
            type="button"
            data-testid={`${name}-first`}
            onKeyDown={(event) => {
              if (event.key === 'Enter') props.onEnter?.(event)
            }}
          >
            first
          </button>
          <button type="button" data-testid={`${name}-second`}>
            second
          </button>
        </>
      )}
    </>
  )
}

/** Reports a completed exit as it unmounts (a child popup's presence). */
function ExitOnUnmount(props: { onExit: () => void }) {
  const { onExit } = props
  React.useLayoutEffect(() => () => onExit(), [onExit])
  return null
}

interface HarnessProps extends Focus {
  outsidePress?: OutsidePressMode
  /** The popup's own child reports the exit, before the root closes. */
  exitFromChild?: boolean
}

/** A trigger and a portaled popup on `useLayer`, closed at first. */
function Harness(props: HarnessProps) {
  const [open, setOpen] = React.useState(false)
  const openType = React.useRef<LayerOpenType>('')
  const closeCause = React.useRef<LayerCloseCause<Event> | undefined>(undefined)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const initialFocus: LayerInitialFocus<Node> | undefined = {
    first: undefined,
    none: false,
    named: () => popupRef.current?.querySelector('[data-testid$="second"]'),
    popup: () => popupRef.current,
  }[props.initialFocus ?? 'first']
  const finalFocus: LayerFinalFocus<Node> = {
    default: true,
    none: false,
    named: () => named(),
  }[props.finalFocus ?? 'default']
  const { popupProps, triggerProps, onExitComplete } = useLayer({
    open,
    contains: (target) =>
      !!(
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ),
    getPopup: () => popupRef.current,
    getTrigger: () => triggerRef.current,
    outsidePress: props.outsidePress ?? 'click',
    openType: openType.current,
    initialFocus,
    finalFocus,
    getCloseCause: () => closeCause.current,
    onDismiss: () => {
      closeCause.current = undefined
      setOpen(false)
      return 'applied'
    },
  })
  // Nothing animates: the exit completes as the popup unmounts
  const wasOpen = React.useRef(false)
  React.useLayoutEffect(() => {
    if (wasOpen.current && !open && !props.exitFromChild) onExitComplete()
    wasOpen.current = open
  }, [open, onExitComplete, props.exitFromChild])
  // A script's open, from the opener on the page
  React.useEffect(() => {
    const opener = document.querySelector('[data-testid="opener"]')
    const openByScript = () => {
      openType.current = null
      setOpen(true)
    }
    opener?.addEventListener('click', openByScript)
    return () => opener?.removeEventListener('click', openByScript)
  }, [])
  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        data-testid="layer-trigger"
        {...triggerProps}
        onPointerDown={(event) => {
          openType.current = event.pointerType as LayerOpenType
        }}
        onPointerEnter={() => {
          if (!props.hover) return
          openType.current = 'hover'
          setOpen(true)
        }}
        onKeyDown={(event) => {
          triggerProps.onKeyDown(event)
          if (event.key === 'Enter') openType.current = 'keyboard'
        }}
        onClick={() => {
          if (!props.hover) setOpen((value) => !value)
        }}
      >
        trigger
      </button>
      {open &&
        createPortal(
          <div ref={popupRef} role="dialog" tabIndex={-1} {...popupProps}>
            <Content
              name="layer"
              content={props.content}
              onEnter={(event) => {
                // A row's Enter closes the popup, as a menu's does
                closeCause.current = {
                  reason: 'item-press',
                  event: event.nativeEvent,
                }
                setOpen(false)
              }}
            />
            {props.exitFromChild && <ExitOnUnmount onExit={onExitComplete} />}
          </div>,
          document.body,
        )}
    </>
  )
}

function baseFocus(props: Focus, popup: () => HTMLElement | null) {
  return {
    initialFocus: {
      first: undefined,
      none: false,
      named: () =>
        popup()?.querySelector<HTMLElement>('[data-testid$="second"]') ?? null,
      popup: () => popup(),
    }[props.initialFocus ?? 'first'],
    finalFocus: {
      default: undefined,
      none: false,
      named: () => named(),
    }[props.finalFocus ?? 'default'],
  }
}

/** Base UI's Popover, non-modal, opened by its trigger or by the opener. */
function BasePopover(props: Focus) {
  const [open, setOpen] = React.useState(false)
  const popupRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const opener = document.querySelector('[data-testid="opener"]')
    const openByScript = () => setOpen(true)
    opener?.addEventListener('click', openByScript)
    return () => opener?.removeEventListener('click', openByScript)
  }, [])
  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
      <Popover.Trigger
        data-testid="base-trigger"
        openOnHover={props.hover}
        delay={0}
      >
        trigger
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup
            ref={popupRef}
            {...baseFocus(props, () => popupRef.current)}
          >
            <Content
              name="base"
              content={props.content}
              onEnter={() => setOpen(false)}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** Base UI's Dialog (the Dialog kind's focus: the same as a Popover's). */
function BaseDialog(props: Focus) {
  const popupRef = React.useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root>
      <Dialog.Trigger data-testid="base-trigger">trigger</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup
          ref={popupRef}
          style={{ position: 'fixed', top: 200, left: 40, zIndex: 1 }}
          {...baseFocus(props, () => popupRef.current)}
        >
          <Content name="base" content={props.content} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const trigger = () => screen.getByText('trigger')

async function clickOpen() {
  await userEvent.click(trigger())
  await sleep()
}

async function keyOpen() {
  trigger().focus()
  await userEvent.keyboard('{Enter}')
  await sleep()
}

async function escapeAfter(open: () => Promise<void>) {
  await open()
  await userEvent.keyboard('{Escape}')
  await sleep()
}

interface Script {
  name: string
  focus?: Focus
  run: () => Promise<void>
  /** Where focus is at the end, by Base UI. */
  expected: string | undefined
  /** Whether focus returned to the trigger asking for a focus ring. */
  ring?: boolean
  /** Whether the popup is open at the end. */
  open?: boolean
}

const scripts: Script[] = [
  {
    name: 'a click opens it: its first tabbable',
    run: clickOpen,
    expected: 'first',
  },
  {
    name: 'Enter opens it: its first tabbable',
    run: keyOpen,
    expected: 'first',
  },
  {
    name: 'hidden and disabled controls before the first one that can take focus',
    focus: { content: 'hidden' },
    run: clickOpen,
    expected: 'first',
  },
  {
    name: 'a row a layout effect makes tabbable',
    focus: { content: 'late' },
    run: clickOpen,
    expected: 'late',
  },
  {
    name: 'initialFocus false: focus stays',
    focus: { initialFocus: 'none' },
    run: clickOpen,
    expected: 'trigger',
  },
  {
    name: 'initialFocus naming an element',
    focus: { initialFocus: 'named' },
    run: clickOpen,
    expected: 'second',
  },
  {
    name: 'Escape after a click: back to the trigger, asking for a focus ring',
    run: () => escapeAfter(clickOpen),
    expected: 'trigger',
    ring: true,
  },
  {
    name: 'Enter on a row closes it: it stays closed, focus on the trigger',
    run: async () => {
      await keyOpen()
      await userEvent.keyboard('{Enter}')
      await sleep()
    },
    expected: 'trigger',
    open: false,
  },
  {
    name: 'a hover opens it, Escape: back to the trigger',
    focus: { hover: true },
    run: async () => {
      await userEvent.hover(trigger())
      await sleep(150)
      await userEvent.keyboard('{Escape}')
      await sleep()
    },
    expected: 'trigger',
  },
  {
    name: 'a press outside on a field: focus stays on it',
    run: async () => {
      await clickOpen()
      await userEvent.click(byId('field'))
      await sleep()
    },
    expected: 'field',
  },
  {
    name: 'a press outside on nothing focusable: back to the trigger, no focus ring',
    run: async () => {
      await clickOpen()
      await userEvent.click(byId('blank'))
      await sleep()
    },
    expected: 'trigger',
    ring: false,
  },
  {
    name: 'a script’s open, then Escape: back to what had focus',
    run: async () => {
      await userEvent.click(byId('opener'))
      await sleep()
      await userEvent.keyboard('{Escape}')
      await sleep()
    },
    expected: 'opener',
  },
  {
    name: 'finalFocus naming an element',
    focus: { finalFocus: 'named' },
    run: () => escapeAfter(clickOpen),
    expected: 'named',
  },
  {
    name: 'finalFocus false: focus goes nowhere',
    focus: { finalFocus: 'none' },
    run: () => escapeAfter(clickOpen),
    expected: 'BODY',
  },
]

/** Runs `script` on `popup`, and returns where it left focus. */
async function outcome(script: Script, popup: React.ReactNode) {
  ringRequests = []
  const view = render(<Page>{popup}</Page>)
  await script.run()
  const result = {
    focused: focused(),
    ring: ringRequests.at(-1),
    open: document.querySelector('[role="dialog"]') !== null,
  }
  view.unmount()
  return result
}

function expectOutcome(
  result: Awaited<ReturnType<typeof outcome>>,
  script: Script,
) {
  expect(result.focused).toBe(script.expected)
  if (script.ring !== undefined) expect(result.ring).toBe(script.ring)
  if (script.open !== undefined) expect(result.open).toBe(script.open)
}

describe('focus: the layer against Base UI’s Popover', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      expectOutcome(
        await outcome(script, <BasePopover {...script.focus} />),
        script,
      )
      expectOutcome(
        await outcome(script, <Harness {...script.focus} />),
        script,
      )
    })
  }
})

describe('focus: the layer against Base UI’s Dialog', () => {
  const dialogScripts = scripts.filter((script) =>
    [
      'a click opens it: its first tabbable',
      'Escape after a click: back to the trigger, asking for a focus ring',
    ].includes(script.name),
  )
  for (const script of dialogScripts) {
    it(script.name, async () => {
      expectOutcome(
        await outcome(script, <BaseDialog {...script.focus} />),
        script,
      )
      expectOutcome(
        await outcome(script, <Harness {...script.focus} />),
        script,
      )
    })
  }
})

describe('focus return in useLayer', () => {
  it('returns to the trigger when the popup’s child reports the exit before the root closes', async () => {
    const script = scripts.find((each) => each.name.startsWith('Escape after'))
    if (!script) throw new Error('missing script')
    expectOutcome(await outcome(script, <Harness exitFromChild />), script)
  })

  it('returns to the trigger after a press on nothing focusable closed it as it started (pointerdown)', async () => {
    const script = scripts.find((each) =>
      each.name.startsWith('a press outside on nothing'),
    )
    if (!script) throw new Error('missing script')
    expectOutcome(
      await outcome(script, <Harness outsidePress="pointerdown" />),
      script,
    )
  })
})

describe('domLayerEnvironment.focus', () => {
  it('focuses without scrolling the page with preventScroll', async () => {
    render(
      <>
        <div style={{ height: 3000 }} />
        <button type="button" data-testid="far">
          far
        </button>
      </>,
    )
    window.scrollTo(0, 0)
    domLayerEnvironment(document).focus(byId('far'), { preventScroll: true })
    await sleep()

    expect(byId('far')).toHaveFocus()
    expect(window.scrollY).toBe(0)
  })

  it('remembers no page node, and forgets what left the page', async () => {
    render(
      <button type="button" data-testid="kept">
        kept
      </button>,
    )
    const gone = document.createElement('button')
    document.body.append(gone)
    const environment = domLayerEnvironment(document)
    environment.rememberFocus(byId('kept'))
    environment.rememberFocus(gone)
    gone.remove()
    // More than it keeps (20): none of them takes a place
    for (let index = 0; index < 20; index++) {
      environment.rememberFocus(document.body)
      environment.rememberFocus(document.documentElement)
    }

    expect(environment.lastFocused()).toBe(byId('kept'))
  })
})
