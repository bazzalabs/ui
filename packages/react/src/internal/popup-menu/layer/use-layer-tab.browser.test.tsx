import { Combobox } from '@base-ui/react/combobox'
import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { useLayer } from './use-layer.js'

// ============================================================================
// Tab out of a popup on useLayer (UI-768): its focus guards, the Dialog
// kind's trap, and Tab from its trigger, an anchor input or the page,
// against Base UI's Popover, Combobox and Dialog for the same scripts
// ============================================================================

const sleep = (ms = 100) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

/** What has focus, named without its popup's name (`base-`, `layer-`). */
function focused() {
  const id = document.activeElement?.getAttribute('data-testid')
  return id?.replace(/^(base|layer)-/, '') ?? document.activeElement?.tagName
}

/** What each popup was closed for, as `[reason]`. */
let closes: string[] = []

interface PageProps {
  children: React.ReactNode
  /** Nothing tabbable after the popup's trigger or anchor. */
  nothingAfter?: boolean
}

/** The page: its first tabbable, one before the popup, one after it. */
function Page(props: PageProps) {
  return (
    <>
      <button type="button" data-testid="pagefirst">
        page first
      </button>
      <button type="button" data-testid="before">
        before
      </button>
      {props.children}
      {!props.nothingAfter && (
        <button type="button" data-testid="after">
          after
        </button>
      )}
    </>
  )
}

interface PopupProps {
  /** An input that keeps focus outside the popup (a combobox's), no trigger. */
  anchor?: boolean
  trapFocus?: boolean
  /** Focus goes to the popup element itself as it opens. */
  focusPopup?: boolean
  /** The popup's content is an input that focuses itself as it mounts. */
  autoFocusInput?: boolean
  /** Opened by the pointer resting on its trigger. */
  hover?: boolean
  /** The anchor's popup holds a tabbable button too. */
  button?: boolean
  /** The first row's own `tabIndex`, as a roving List sets it. */
  firstTabIndex?: number
}

/** A popup on `useLayer`, opened by its trigger (or its anchor's typing). */
function Harness(props: PopupProps) {
  const [open, setOpen] = React.useState(false)
  const [openType, setOpenType] = React.useState<'hover' | undefined>()
  const triggerRef = React.useRef<HTMLElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const { popupProps, triggerProps, anchorProps, focusGuards, onExitComplete } =
    useLayer({
      open,
      contains: (target) =>
        !!(
          triggerRef.current?.contains(target) ||
          popupRef.current?.contains(target)
        ),
      getPopup: () => popupRef.current,
      getTrigger: () => triggerRef.current,
      outsidePress: 'click',
      openType,
      initialFocus: props.anchor
        ? false
        : props.focusPopup
          ? () => popupRef.current
          : undefined,
      trapFocus: props.trapFocus,
      focusGuards: !props.anchor,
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
      {props.anchor ? (
        <input
          ref={triggerRef as React.Ref<HTMLInputElement>}
          aria-label="anchor"
          data-testid="layer-anchor"
          {...anchorProps}
          onChange={() => setOpen(true)}
        />
      ) : (
        <button
          type="button"
          ref={triggerRef as React.Ref<HTMLButtonElement>}
          data-testid="layer-trigger"
          {...triggerProps}
          onClick={() => setOpen((value) => !value)}
          onPointerEnter={() => {
            if (!props.hover) return
            setOpenType('hover')
            setOpen(true)
          }}
        >
          trigger
        </button>
      )}
      {open &&
        createPortal(
          <>
            {focusGuards && <span {...focusGuards.start} />}
            <div
              ref={popupRef}
              role="dialog"
              tabIndex={-1}
              data-testid="layer-popup"
              {...popupProps}
            >
              {props.anchor ? (
                <>
                  {props.button && (
                    <button type="button" data-testid="layer-inside">
                      inside
                    </button>
                  )}
                  {/* A combobox's rows: focus stays in its input */}
                  <div>apple</div>
                </>
              ) : props.autoFocusInput ? (
                <AutoFocusInput testId="layer-auto" />
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="layer-first"
                    tabIndex={props.firstTabIndex}
                  >
                    first
                  </button>
                  <button type="button" data-testid="layer-last">
                    last
                  </button>
                </>
              )}
            </div>
            {focusGuards && <span {...focusGuards.end} />}
          </>,
          document.body,
        )}
    </>
  )
}

function AutoFocusInput(props: { testId: string }) {
  // biome-ignore lint/a11y/noAutofocus: the input focusing itself as it mounts is the case under test
  return <input aria-label="auto" data-testid={props.testId} autoFocus />
}

function BasePopover(props: PopupProps) {
  const popupRef = React.useRef<HTMLDivElement>(null)
  return (
    <Popover.Root
      modal={false}
      onOpenChange={(open, details) => {
        if (!open) closes.push(details.reason)
      }}
    >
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
            data-testid="base-popup"
            initialFocus={props.focusPopup ? () => popupRef.current : undefined}
          >
            {props.autoFocusInput ? (
              <AutoFocusInput testId="base-auto" />
            ) : (
              <>
                <button type="button" data-testid="base-first">
                  first
                </button>
                <button type="button" data-testid="base-last">
                  last
                </button>
              </>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function BaseCombobox(props: PopupProps) {
  return (
    <Combobox.Root
      items={['apple', 'banana']}
      onOpenChange={(open, details) => {
        if (!open) closes.push(details.reason)
      }}
    >
      <Combobox.Input aria-label="anchor" data-testid="base-anchor" />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup data-testid="base-popup">
            {props.button && (
              <button type="button" data-testid="base-inside">
                inside
              </button>
            )}
            <Combobox.List>
              {(item: string) => (
                <Combobox.Item key={item} value={item}>
                  {item}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function BaseDialog(props: PopupProps) {
  const popupRef = React.useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root
      onOpenChange={(open, details) => {
        if (!open) closes.push(details.reason)
      }}
    >
      <Dialog.Trigger data-testid="base-trigger">trigger</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup
          ref={popupRef}
          data-testid="base-popup"
          style={{ position: 'fixed', top: 200, left: 40, zIndex: 1 }}
          initialFocus={props.focusPopup ? () => popupRef.current : undefined}
        >
          <button type="button" data-testid="base-first">
            first
          </button>
          <button type="button" data-testid="base-last">
            last
          </button>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const TAB = '{Tab}'
const SHIFT_TAB = '{Shift>}{Tab}{/Shift}'
const trigger = () => screen.getByText('trigger')
const last = () => document.querySelector<HTMLElement>('[data-testid$="-last"]')
const popupOpen = () =>
  document.querySelector('[data-testid$="-popup"]') !== null

async function openByTrigger() {
  await userEvent.click(trigger())
  await sleep()
}

async function openByTyping() {
  await userEvent.click(screen.getByLabelText('anchor'))
  await userEvent.keyboard('a')
  await sleep()
}

interface Script {
  name: string
  popup?: PopupProps
  page?: Omit<PageProps, 'children'>
  run: () => Promise<void>
  /** Where focus ends, whether the popup is open, what closed it: Base UI's. */
  expected: { focused: string | undefined; open: boolean; closes: string[] }
}

/** Runs `script` on `popup`, and returns what it left. */
async function outcome(script: Script, popup: React.ReactNode) {
  closes = []
  const view = render(<Page {...script.page}>{popup}</Page>)
  await script.run()
  // Base UI's Popover reports one focus-out twice (its guard and its focus
  // manager): once is the decision
  const result = {
    focused: focused(),
    open: popupOpen(),
    closes: [...new Set(closes)],
  }
  view.unmount()
  return result
}

const popoverScripts: Script[] = [
  {
    name: 'Tab from the popup’s last tabbable: to the button after the trigger, closed (focus-out)',
    run: async () => {
      await openByTrigger()
      last()?.focus()
      await userEvent.keyboard(TAB)
      await sleep()
    },
    expected: { focused: 'after', open: false, closes: ['focus-out'] },
  },
  {
    name: 'Tab from the popup’s last tabbable with nothing after the trigger: round to the page’s first, closed',
    page: { nothingAfter: true },
    run: async () => {
      await openByTrigger()
      last()?.focus()
      await userEvent.keyboard(TAB)
      await sleep()
    },
    expected: { focused: 'pagefirst', open: false, closes: ['focus-out'] },
  },
  {
    name: 'Shift+Tab from the popup’s first tabbable: to the trigger, still open',
    run: async () => {
      await openByTrigger()
      await userEvent.keyboard(SHIFT_TAB)
      await sleep()
    },
    expected: { focused: 'trigger', open: true, closes: [] },
  },
  {
    name: 'Tab with focus on the popup itself: its first tabbable',
    popup: { focusPopup: true },
    run: async () => {
      await openByTrigger()
      await userEvent.keyboard(TAB)
      await sleep()
    },
    expected: { focused: 'first', open: true, closes: [] },
  },
  {
    name: 'Shift+Tab with focus on the popup itself: to the trigger, still open',
    popup: { focusPopup: true },
    run: async () => {
      await openByTrigger()
      await userEvent.keyboard(SHIFT_TAB)
      await sleep()
    },
    expected: { focused: 'trigger', open: true, closes: [] },
  },
  {
    name: 'Tab from the trigger while it’s open: into the popup',
    run: async () => {
      await openByTrigger()
      trigger().focus()
      await sleep()
      await userEvent.keyboard(TAB)
      await sleep()
    },
    expected: { focused: 'first', open: true, closes: [] },
  },
  {
    name: 'Tab from an input that focused itself as the popup mounted: to the button after the trigger, closed (focus-out)',
    popup: { autoFocusInput: true },
    run: async () => {
      await openByTrigger()
      await userEvent.keyboard(TAB)
      await sleep()
    },
    expected: { focused: 'after', open: false, closes: ['focus-out'] },
  },
  {
    name: 'Tab from the page’s last element with a hover-opened popup open: into the popup, still open',
    popup: { hover: true },
    run: async () => {
      await userEvent.hover(trigger())
      await sleep(300)
      screen.getByTestId('after').focus()
      await sleep()
      await userEvent.keyboard(TAB)
      await sleep()
    },
    expected: { focused: 'first', open: true, closes: [] },
  },
  {
    name: 'Tab from the page’s last element while it’s open: past the popup, to the page, still open',
    run: async () => {
      await openByTrigger()
      screen.getByTestId('after').focus()
      await sleep()
      await userEvent.keyboard(TAB)
      await sleep()
    },
    expected: { focused: 'BODY', open: true, closes: [] },
  },
]

describe('Tab: the layer against Base UI’s Popover', () => {
  for (const script of popoverScripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BasePopover {...script.popup} />)).toEqual(
        script.expected,
      )
      expect(await outcome(script, <Harness {...script.popup} />)).toEqual(
        script.expected,
      )
    })
  }
})

describe('Tab: the layer against Base UI’s Combobox, from its input', () => {
  const scripts: Script[] = [
    ...(
      [
        [TAB, 'after'],
        [SHIFT_TAB, 'before'],
      ] as const
    ).map(
      ([key, to]): Script => ({
        name: `${key === TAB ? 'Tab' : 'Shift+Tab'} from the input: to the button ${to} it, past the popup’s button, closed (focus-out)`,
        popup: { button: true },
        run: async () => {
          await openByTyping()
          await userEvent.keyboard(key)
          await sleep()
        },
        expected: { focused: to, open: false, closes: ['focus-out'] },
      }),
    ),
    {
      name: 'Tab twice from the input, the page’s last tabbable: to the page, then round to its first, still open',
      page: { nothingAfter: true },
      run: async () => {
        await openByTyping()
        await userEvent.keyboard(TAB)
        await sleep()
        await userEvent.keyboard(TAB)
        await sleep()
      },
      expected: { focused: 'pagefirst', open: true, closes: [] },
    },
    {
      name: 'Tab twice from the input, the page’s last tabbable, with a tabbable button in the popup: to the button, then the page, still open',
      page: { nothingAfter: true },
      popup: { button: true },
      run: async () => {
        await openByTyping()
        await userEvent.keyboard(TAB)
        await sleep()
        expect(focused()).toBe('inside')
        await userEvent.keyboard(TAB)
        await sleep()
      },
      expected: { focused: 'BODY', open: true, closes: [] },
    },
  ]
  for (const script of scripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BaseCombobox {...script.popup} />)).toEqual(
        script.expected,
      )
      expect(
        await outcome(script, <Harness anchor {...script.popup} />),
      ).toEqual(script.expected)
    })
  }
})

describe('Tab: the layer against Base UI’s Dialog (the trap)', () => {
  const scripts: Script[] = [
    {
      name: 'Tab from the last tabbable wraps to the first',
      run: async () => {
        await openByTrigger()
        last()?.focus()
        await userEvent.keyboard(TAB)
        await sleep()
      },
      expected: { focused: 'first', open: true, closes: [] },
    },
    {
      name: 'Shift+Tab from the first tabbable wraps to the last',
      run: async () => {
        await openByTrigger()
        await userEvent.keyboard(SHIFT_TAB)
        await sleep()
      },
      expected: { focused: 'last', open: true, closes: [] },
    },
    {
      name: 'Tab with focus on the popup itself: its first tabbable',
      popup: { focusPopup: true },
      run: async () => {
        await openByTrigger()
        await userEvent.keyboard(TAB)
        await sleep()
      },
      expected: { focused: 'first', open: true, closes: [] },
    },
    {
      name: 'Shift+Tab with focus on the popup itself wraps to the last',
      popup: { focusPopup: true },
      run: async () => {
        await openByTrigger()
        await userEvent.keyboard(SHIFT_TAB)
        await sleep()
      },
      expected: { focused: 'last', open: true, closes: [] },
    },
  ]
  for (const script of scripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BaseDialog {...script.popup} />)).toEqual(
        script.expected,
      )
      expect(
        await outcome(script, <Harness trapFocus {...script.popup} />),
      ).toEqual(script.expected)
    })
  }
})

describe('Tab in a trapped popup with nothing tabbable', () => {
  function Empty() {
    const popupRef = React.useRef<HTMLDivElement>(null)
    const { popupProps, focusGuards } = useLayer({
      open: true,
      contains: (target) => !!popupRef.current?.contains(target),
      getPopup: () => popupRef.current,
      trapFocus: true,
      onDismiss: () => 'applied',
    })
    return createPortal(
      <>
        <span {...focusGuards?.start} />
        <div
          ref={popupRef}
          role="dialog"
          tabIndex={-1}
          data-testid="popup"
          {...popupProps}
        />
        <span {...focusGuards?.end} />
      </>,
      document.body,
    )
  }

  it('keeps focus where it is', async () => {
    render(
      <Page>
        <Empty />
      </Page>,
    )
    await sleep()
    expect(focused()).toBe('popup')

    await userEvent.keyboard(TAB)
    await sleep()
    expect(focused()).toBe('popup')
  })
})

describe('Tab order while focus is outside the popup', () => {
  /** Opens it, then moves focus out, which takes it out of Tab's order. */
  async function openThenLeave(firstTabIndex: number) {
    const view = render(
      <Page>
        <Harness firstTabIndex={firstTabIndex} />
      </Page>,
    )
    await openByTrigger()
    screen.getByTestId('after').focus()
    await sleep()
    const rerender = async (tabIndex: number) => {
      view.rerender(
        <Page>
          <Harness firstTabIndex={tabIndex} />
        </Page>,
      )
      await sleep()
    }
    return { view, rerender, first: screen.getByTestId('layer-first') }
  }

  it('keeps a tabIndex its owner changed meanwhile, as focus comes back', async () => {
    const { view, rerender, first } = await openThenLeave(0)
    expect(first.getAttribute('tabindex')).toBe('-1')

    await rerender(-1)
    screen.getByTestId('layer-last').focus()
    await sleep()

    expect(first.getAttribute('tabindex')).toBe('-1')
    view.unmount()
  })

  it('keeps the last of two tabIndex writes its owner made at once', async () => {
    const { view, first } = await openThenLeave(0)

    first.setAttribute('tabindex', '1')
    first.setAttribute('tabindex', '2')
    await sleep()
    expect(first.getAttribute('tabindex')).toBe('-1')
    screen.getByTestId('layer-last').focus()
    await sleep()

    expect(first.getAttribute('tabindex')).toBe('2')
    view.unmount()
  })

  it('keeps a tabIndex its owner wrote just as focus came back', async () => {
    const { view, first } = await openThenLeave(0)

    first.setAttribute('tabindex', '2')
    screen.getByTestId('layer-last').focus()
    await sleep()

    expect(first.getAttribute('tabindex')).toBe('2')
    view.unmount()
  })

  it('takes out a row its owner made tabbable meanwhile, and puts it back with focus', async () => {
    const { view, rerender, first } = await openThenLeave(-1)

    await rerender(0)
    expect(first.getAttribute('tabindex')).toBe('-1')
    screen.getByTestId('layer-last').focus()
    await sleep()

    expect(first.getAttribute('tabindex')).toBe('0')
    view.unmount()
  })
})
