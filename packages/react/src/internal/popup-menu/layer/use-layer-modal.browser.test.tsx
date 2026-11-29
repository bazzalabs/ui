import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import {
  type LayerKind,
  type LayerModal,
  type LayerOpenType,
  modalSettings,
} from '@bazza-ui/menu-core'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { backdrop, scrollLocked, tap } from './test-helpers.js'
import { useLayer } from './use-layer.js'

// ============================================================================
// A popup's scroll lock and backdrop on useLayer (UI-766), by its kind's
// `modal` (`modalSettings`), against Base UI's Popover and Dialog for the
// same scripts
// ============================================================================

const sleep = (ms = 200) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

interface PopupProps {
  modal: LayerModal
  /** Opened by the pointer resting on its trigger. */
  hover?: boolean
  /** The popup's width (a touch's open locks only a full-width popover). */
  width?: string
  /** Its exit animation's length: it stays mounted that long once closed. */
  exit?: number
}

interface HarnessProps extends PopupProps {
  kind: LayerKind
  /**
   * Its portal finds its container a commit after it opens (as Base UI's
   * `FloatingPortal` does, from a layout effect).
   */
  lateContainer?: boolean
  /**
   * The backdrop renders outside the popup's mount, and the popup reports
   * its exit itself, as it unmounts (before its layer closes).
   */
  exitFromPopup?: boolean
}

/** Reports `onExit` as it unmounts. */
function ExitReporter(props: { onExit: () => void }) {
  const { onExit } = props
  React.useLayoutEffect(() => () => onExit(), [onExit])
  return null
}

/** A popup on `useLayer` of `kind`, opened by its trigger. */
function Harness(props: HarnessProps) {
  const [open, setOpen] = React.useState(false)
  const [openType, setOpenType] = React.useState<LayerOpenType>('')
  // Mounted while open, and while its exit runs
  const [exiting, setExiting] = React.useState(false)
  const [wasOpen, setWasOpen] = React.useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    setExiting(!open && !!props.exit)
  }
  const mounted = open || exiting
  React.useEffect(() => {
    if (!exiting) return undefined
    const timeout = setTimeout(() => setExiting(false), props.exit)
    return () => clearTimeout(timeout)
  }, [exiting, props.exit])
  const [lateContainer, setLateContainer] = React.useState<HTMLElement | null>(
    null,
  )
  React.useLayoutEffect(() => {
    setLateContainer(mounted ? document.body : null)
  }, [mounted])
  const container = props.lateContainer ? lateContainer : document.body
  const pointerType = React.useRef('')
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const { popupProps, triggerProps, backdropProps, onExitComplete } = useLayer({
    ...modalSettings(props.kind, props.modal),
    open,
    openType,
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
    if (!mounted && !props.exitFromPopup) onExitComplete()
  }, [mounted, onExitComplete, props.exitFromPopup])
  const backdropElement = backdropProps && <div {...backdropProps} />
  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        data-testid="layer-trigger"
        {...triggerProps}
        onPointerDown={(event) => {
          pointerType.current = event.pointerType
        }}
        onClick={() => {
          setOpenType((pointerType.current || 'mouse') as LayerOpenType)
          setOpen(true)
        }}
        onPointerEnter={() => {
          if (!props.hover) return
          setOpenType('hover')
          setOpen(true)
        }}
      >
        trigger
      </button>
      {props.exitFromPopup &&
        backdropElement &&
        createPortal(backdropElement, document.body)}
      {mounted &&
        container &&
        createPortal(
          <>
            {!props.exitFromPopup && backdropElement}
            <div
              ref={popupRef}
              role="dialog"
              tabIndex={-1}
              data-testid="layer-popup"
              style={{ width: props.width ?? 120 }}
              {...popupProps}
            >
              popup
              {props.exitFromPopup && <ExitReporter onExit={onExitComplete} />}
            </div>
          </>,
          container,
        )}
    </>
  )
}

function BasePopover(props: PopupProps) {
  return (
    <Popover.Root modal={props.modal}>
      <Popover.Trigger
        data-testid="base-trigger"
        openOnHover={props.hover}
        delay={0}
      >
        trigger
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner style={{ width: props.width ?? 120 }}>
          <Popover.Popup
            data-testid="base-popup"
            style={
              props.exit ? { transition: `opacity ${props.exit}ms` } : undefined
            }
            className={props.exit ? 'exits' : undefined}
          >
            popup
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function BaseDialog(props: PopupProps) {
  return (
    <Dialog.Root modal={props.modal}>
      <Dialog.Trigger data-testid="base-trigger">trigger</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup
          data-testid="base-popup"
          style={{ position: 'fixed', top: 200, left: 40, width: 120 }}
        >
          popup
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const trigger = () => screen.getByText('trigger')
const popupOpen = () =>
  document.querySelector('[data-testid$="-popup"]') !== null

async function click() {
  await userEvent.click(trigger())
  await sleep()
}

async function hover() {
  await userEvent.hover(trigger())
  await sleep(400)
}

async function tapTrigger() {
  tap(trigger())
  await sleep()
}

interface Script {
  name: string
  popup: PopupProps
  /** What only the harness takes, to stand for Base UI's way. */
  harness?: Partial<HarnessProps>
  run: () => Promise<void>
  /** Base UI's: whether it's open, the page's scroll lock, its backdrop. */
  expected: { open: boolean; lock: boolean; backdrop: string }
}

/** Runs `script` on `popup`, above a page taller than the viewport. */
async function outcome(script: Script, popup: React.ReactNode) {
  const view = render(
    <>
      {popup}
      <div style={{ height: 2000 }}>page</div>
    </>,
  )
  await script.run()
  const result = {
    open: popupOpen(),
    lock: scrollLocked(),
    backdrop: backdrop(trigger()),
  }
  view.unmount()
  return result
}

const CUT_OUT = { open: true, lock: true, backdrop: 'cutout' }
const NONE = { open: true, lock: false, backdrop: 'none' }

describe('scroll lock and backdrop: the popover kind against Base UI’s Popover', () => {
  const scripts: Script[] = [
    {
      name: 'modal, opened by a click: both, cut out around the trigger',
      popup: { modal: true },
      run: click,
      expected: CUT_OUT,
    },
    {
      name: "modal='trap-focus': neither",
      popup: { modal: 'trap-focus' },
      run: click,
      expected: NONE,
    },
    {
      name: 'modal={false}: neither',
      popup: { modal: false },
      run: click,
      expected: NONE,
    },
    {
      name: 'modal, opened by a hover: neither',
      popup: { modal: true, hover: true },
      run: hover,
      expected: NONE,
    },
    {
      name: 'modal, opened by a tap, narrower than the page: the backdrop, no lock',
      popup: { modal: true },
      run: tapTrigger,
      expected: { ...CUT_OUT, lock: false },
    },
    {
      name: 'modal, opened by a tap, within 20px of the page’s width: both',
      popup: { modal: true, width: 'calc(100vw - 18px)' },
      run: tapTrigger,
      expected: CUT_OUT,
    },
    {
      name: 'modal, opened by a tap, 22px narrower than the page: the backdrop, no lock',
      popup: { modal: true, width: 'calc(100vw - 22px)' },
      run: tapTrigger,
      expected: { ...CUT_OUT, lock: false },
    },
    {
      name: 'modal, opened by a tap, within 20px of the page’s width, its portal a commit late: both',
      popup: { modal: true, width: 'calc(100vw - 18px)' },
      // Base UI's portal is always a commit late
      harness: { lateContainer: true },
      run: tapTrigger,
      expected: CUT_OUT,
    },
    {
      name: 'modal, opened by a hover, then clicked: both, from the click',
      popup: { modal: true, hover: true },
      run: async () => {
        // Within Base UI's 500ms after a hover's open, a click keeps it open
        // (later, it closes it): well inside it, whatever the load
        await userEvent.hover(trigger())
        await sleep(100)
        await click()
      },
      expected: CUT_OUT,
    },
    {
      name: 'modal, closed by Escape: neither, once it exited',
      popup: { modal: true },
      run: async () => {
        await click()
        await userEvent.keyboard('{Escape}')
        await sleep()
      },
      expected: { open: false, lock: false, backdrop: 'none' },
    },
  ]
  for (const script of scripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BasePopover {...script.popup} />)).toEqual(
        script.expected,
      )
      expect(
        await outcome(
          script,
          <Harness kind="popover" {...script.popup} {...script.harness} />,
        ),
      ).toEqual(script.expected)
    })
  }
})

describe('scroll lock and backdrop: the dialog kind against Base UI’s Dialog', () => {
  const COVERED = { open: true, lock: true, backdrop: 'full' }
  const scripts: Script[] = [
    {
      name: 'modal: both, covering the page',
      popup: { modal: true },
      run: click,
      expected: COVERED,
    },
    {
      name: 'modal={false}: neither',
      popup: { modal: false },
      run: click,
      expected: NONE,
    },
    {
      name: 'modal, opened by a tap, narrower than the page: both (no touch rule)',
      popup: { modal: true },
      run: tapTrigger,
      expected: COVERED,
    },
    {
      name: 'modal, closed by Escape: neither, once it exited',
      popup: { modal: true },
      run: async () => {
        await click()
        await userEvent.keyboard('{Escape}')
        await sleep()
      },
      expected: { open: false, lock: false, backdrop: 'none' },
    },
  ]
  for (const script of scripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BaseDialog {...script.popup} />)).toEqual(
        script.expected,
      )
      expect(
        await outcome(script, <Harness kind="dialog" {...script.popup} />),
      ).toEqual(script.expected)
    })
  }
})

describe('the backdrop as the popup exits', () => {
  /** Opens it, closes it, and presses a button under it as it exits. */
  async function pressUnderExit(popup: React.ReactNode) {
    let pressed = 0
    const view = render(
      <>
        <style>{'.exits[data-ending-style] { opacity: 0 }'}</style>
        {popup}
        <button
          type="button"
          style={{
            position: 'fixed',
            top: 300,
            left: 0,
            width: 300,
            height: 200,
          }}
          onClick={() => {
            pressed += 1
          }}
        >
          under
        </button>
      </>,
    )
    await click()
    await userEvent.keyboard('{Escape}')
    await sleep(50)
    const exiting = {
      mounted: popupOpen(),
      backdrop: backdrop(trigger()),
    }
    await userEvent.click(screen.getByText('under'), { force: true })
    view.unmount()
    return { ...exiting, pressed }
  }

  it('lets a press through to the page, as Base UI’s backdrop is inert then', async () => {
    const expected = { mounted: true, backdrop: 'cutout', pressed: 1 }
    expect(await pressUnderExit(<BasePopover modal exit={400} />)).toEqual(
      expected,
    )
    expect(
      await pressUnderExit(<Harness kind="popover" modal exit={400} />),
    ).toEqual(expected)
  })

  it('goes once the exit is reported, even before its layer closes', async () => {
    render(<Harness kind="popover" modal exitFromPopup />)
    await click()
    expect(backdrop(trigger())).toBe('cutout')

    await userEvent.keyboard('{Escape}')
    await sleep()

    expect(popupOpen()).toBe(false)
    expect({ lock: scrollLocked(), backdrop: backdrop(trigger()) }).toEqual({
      lock: false,
      backdrop: 'none',
    })
  })
})

describe('the backdrop', () => {
  it('takes a press outside the popup, which dismisses it', async () => {
    render(
      <>
        <Harness kind="popover" modal />
        <button type="button" data-testid="outside">
          outside
        </button>
      </>,
    )
    await click()
    expect(popupOpen()).toBe(true)

    await userEvent.click(screen.getByTestId('outside'), { force: true })
    await sleep()

    expect(popupOpen()).toBe(false)
  })

  it('lets a press on the trigger through its cutout', async () => {
    render(<Harness kind="popover" modal />)
    await click()
    const { left, top, width, height } = trigger().getBoundingClientRect()

    expect(document.elementFromPoint(left + width / 2, top + height / 2)).toBe(
      trigger(),
    )
  })
})
