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
import { domLayerEnvironment, LAYER_PORTAL } from './dom-environment.js'
import { markedElements } from './test-helpers.js'
import { LayerContext, useLayer } from './use-layer.js'

// ============================================================================
// Base UI's `data-base-ui-inert` marker outside an open popup on useLayer
// (UI-769), by its kind's `modal` (`modalSettings`), against Base UI's
// Popover and Dialog for the same scripts
// ============================================================================

const sleep = (ms = 250) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

interface PopupProps {
  modal: LayerModal
  /** Opened by the pointer resting on its trigger. */
  hover?: boolean
  /**
   * A popup inside it, opened by its own trigger, portaled inside its
   * portal: of the same kind, or (`base`) a Base UI Popover of the
   * consumer's.
   */
  nested?: boolean | 'base'
  /** Its portal stays on the page while it's closed (Base UI's `keepMounted`). */
  keepMounted?: boolean
  /** Its test ids' prefix: `nested-` for the one inside. */
  name?: string
}

interface HarnessProps extends PopupProps {
  kind: LayerKind
  /** Where it portals (an iframe's body, a shadow root), else the page's. */
  portalInto?: () => Element | ShadowRoot
  /** Its portal finds where it goes a commit after it opens, as Base UI's. */
  lateContainer?: boolean
}

/**
 * The portal container of the popup a harness renders in: one inside it
 * portals there, as Base UI's nested portals do.
 */
const PortalContainer = React.createContext<HTMLElement | null>(null)

/** Base UI's own Popover inside a harness's popup, portaled in its portal. */
function ConsumerPopover(props: { keepMounted?: boolean }) {
  const container = React.useContext(PortalContainer)
  return (
    <Popover.Root modal={false}>
      <Popover.Trigger data-testid="nested-base-trigger">
        nested-trigger
      </Popover.Trigger>
      <Popover.Portal container={container} keepMounted={props.keepMounted}>
        <Popover.Positioner data-testid="nested-positioner">
          <Popover.Popup data-testid="nested-base-popup">popup</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * A popup on `useLayer` of `kind`, opened by its trigger, in a portal
 * container of its own as Base UI's: a popover's popup sits in a positioner
 * with its guards, a dialog's guards are its siblings.
 */
function Harness(props: HarnessProps) {
  const name = props.name ?? ''
  const outerContainer = React.useContext(PortalContainer)
  const [late, setLate] = React.useState<Element | ShadowRoot | null>(null)
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null)
  const [open, setOpen] = React.useState(false)
  const [openType, setOpenType] = React.useState<LayerOpenType>('')
  const pointerType = React.useRef('')
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const positionerRef = React.useRef<HTMLDivElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const popover = props.kind !== 'dialog'
  const {
    layer,
    popupProps,
    triggerProps,
    focusGuards,
    backdropProps,
    onExitComplete,
  } = useLayer({
    ...modalSettings(props.kind, props.modal),
    trapFocus: false,
    open,
    openType,
    contains: (target) =>
      !!(
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ),
    getPopup: () => popupRef.current,
    getTrigger: () => triggerRef.current,
    getPositioner: () => positionerRef.current,
    onDismiss: () => {
      setOpen(false)
      return 'applied'
    },
  })
  React.useLayoutEffect(() => {
    if (!open) onExitComplete()
  }, [open, onExitComplete])
  const { portalInto, lateContainer } = props
  React.useLayoutEffect(() => {
    if (lateContainer) setLate(open ? (portalInto?.() ?? null) : null)
  }, [open, portalInto, lateContainer])
  const target = lateContainer
    ? late
    : (portalInto?.() ?? outerContainer ?? document.body)
  const popup = (
    <div
      ref={popupRef}
      role="dialog"
      tabIndex={-1}
      data-testid={`${name}layer-popup`}
      {...popupProps}
    >
      <LayerContext.Provider value={layer}>
        <PortalContainer.Provider value={container}>
          {props.nested === 'base' ? (
            <ConsumerPopover keepMounted={props.keepMounted} />
          ) : props.nested ? (
            <Harness
              kind={props.kind}
              modal={false}
              name="nested-"
              keepMounted={props.keepMounted}
            />
          ) : (
            'popup'
          )}
        </PortalContainer.Provider>
      </LayerContext.Provider>
    </div>
  )
  const guarded = (
    <>
      {focusGuards && <span {...focusGuards.start} />}
      {popup}
      {focusGuards && <span {...focusGuards.end} />}
    </>
  )
  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        data-testid={`${name}layer-trigger`}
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
        {name}trigger
      </button>
      {(open || props.keepMounted) &&
        target &&
        createPortal(
          <div
            ref={setContainer}
            data-testid={`${name}portal`}
            data-layer-portal=""
          >
            {open && backdropProps && <div {...backdropProps} />}
            {popover ? (
              <div
                ref={positionerRef}
                data-testid={`${name}positioner`}
                hidden={!open}
              >
                {guarded}
              </div>
            ) : (
              guarded
            )}
          </div>,
          target,
        )}
    </>
  )
}

function BasePopover(props: PopupProps) {
  const name = props.name ?? ''
  return (
    <Popover.Root modal={props.modal}>
      <Popover.Trigger
        data-testid={`${name}base-trigger`}
        openOnHover={props.hover}
        delay={0}
      >
        {name}trigger
      </Popover.Trigger>
      <Popover.Portal keepMounted={props.keepMounted}>
        <Popover.Positioner data-testid={`${name}positioner`}>
          <Popover.Popup data-testid={`${name}base-popup`}>
            {props.nested ? (
              <BasePopover
                modal={false}
                name="nested-"
                keepMounted={props.keepMounted}
              />
            ) : (
              'popup'
            )}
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
        <Dialog.Popup data-testid="base-popup">
          <button type="button">inside</button>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Whether the popup is open: on the page, and not kept there hidden. */
const popupOpen = (name = '') => {
  const popup = document.querySelector(
    `[data-testid$="${name}base-popup"], [data-testid$="${name}layer-popup"]`,
  )
  return popup !== null && popup.closest('[hidden]') === null
}

async function click(name = '') {
  await userEvent.click(screen.getByText(`${name}trigger`))
  await sleep()
}

interface Script {
  name: string
  popup: PopupProps
  /** What's marked at each step, Base UI's. */
  steps: Array<[() => Promise<void>, string[]]>
}

/** Runs `script`'s steps on `popup`, and returns what each left marked. */
async function outcome(script: Script, popup: React.ReactNode) {
  const view = render(
    <div data-testid="app">
      <button type="button">before</button>
      {popup}
      <div>after</div>
    </div>,
  )
  const marked: string[][] = []
  for (const [step] of script.steps) {
    await step()
    marked.push(markedElements())
  }
  view.unmount()
  // Off the page too: the next run would mark it
  view.container.remove()
  return marked
}

const expected = (script: Script) => script.steps.map(([, marked]) => marked)

describe('the marker: the popover kind against Base UI’s Popover', () => {
  const scripts: Script[] = [
    {
      name: 'modal: the page and the backdrop, none once closed',
      popup: { modal: true },
      steps: [
        [() => click(), ['backdrop', 'page']],
        [
          async () => {
            await userEvent.keyboard('{Escape}')
            await sleep()
          },
          [],
        ],
      ],
    },
    {
      name: 'modal={false}: the page',
      popup: { modal: false },
      steps: [[() => click(), ['page']]],
    },
    {
      name: 'opened by a hover: none; then clicked: the page and the backdrop',
      popup: { modal: true, hover: true },
      steps: [
        [
          async () => {
            // The pointer entering the trigger, dispatched here rather than
            // through the browser: Base UI's popover opens on it at once
            // (no delay), so the click below lands a frame after the open,
            // well inside Base UI's 500ms in which a click keeps a hover's
            // open, whatever the load (later, it closes it)
            const trigger = screen.getByText('trigger')
            act(() => {
              const pointer = { bubbles: true, pointerType: 'mouse' }
              trigger.dispatchEvent(new PointerEvent('pointerover', pointer))
              trigger.dispatchEvent(
                new PointerEvent('pointerenter', { pointerType: 'mouse' }),
              )
              trigger.dispatchEvent(
                new MouseEvent('mouseover', { bubbles: true }),
              )
              trigger.dispatchEvent(new MouseEvent('mouseenter'))
            })
            expect(popupOpen()).toBe(true)
            // A frame, for the marks an open puts on from its effects
            await act(
              () =>
                new Promise<void>((resolve) =>
                  requestAnimationFrame(() => resolve()),
                ),
            )
          },
          [],
        ],
        [
          async () => {
            // At once, with no wait before it
            act(() => {
              screen.getByText('trigger').click()
            })
            await sleep()
          },
          ['backdrop', 'page'],
        ],
      ],
    },
    ...(
      [
        [true, 'a popover kept mounted in its portal'],
        ['base', 'a consumer’s Base UI Popover kept mounted in its portal'],
      ] as const
    ).map(
      ([nested, what]): Script => ({
        name: `${what} (it kept mounted too): its portal is never marked, open or not`,
        popup: { modal: false, nested, keepMounted: true },
        steps: [
          [() => click(), ['page']],
          [
            async () => {
              await click('nested-')
              expect(popupOpen('nested-')).toBe(true)
            },
            ['page', 'positioner'],
          ],
          // Closing a consumer's Base UI popover meets the known edge
          // (below)
          ...(nested === 'base'
            ? []
            : ([
                [
                  async () => {
                    await userEvent.keyboard('{Escape}')
                    await sleep()
                    expect(popupOpen('nested-')).toBe(false)
                  },
                  ['page'],
                ],
              ] as Script['steps'])),
        ],
      }),
    ),
    {
      name: 'a popover opened inside it marks its positioner too, released as it closes',
      popup: { modal: false, nested: true },
      steps: [
        [() => click(), ['page']],
        [
          async () => {
            await click('nested-')
            expect(popupOpen('nested-')).toBe(true)
          },
          ['page', 'positioner'],
        ],
        [
          async () => {
            await userEvent.keyboard('{Escape}')
            await sleep()
            expect(popupOpen('nested-')).toBe(false)
            expect(popupOpen()).toBe(true)
          },
          ['page'],
        ],
      ],
    },
  ]
  for (const script of scripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BasePopover {...script.popup} />)).toEqual(
        expected(script),
      )
      expect(
        await outcome(script, <Harness kind="popover" {...script.popup} />),
      ).toEqual(expected(script))
    })
  }
})

describe('the marker: the dialog kind against Base UI’s Dialog', () => {
  const scripts: Script[] = [
    {
      name: 'modal: the page, the backdrop and its guards',
      popup: { modal: true },
      steps: [[() => click(), ['backdrop', 'guard', 'guard', 'page']]],
    },
    {
      name: "modal='trap-focus': the page and its guards",
      popup: { modal: 'trap-focus' },
      steps: [[() => click(), ['guard', 'guard', 'page']]],
    },
    {
      name: 'modal={false}: the page and its guards, none once closed',
      popup: { modal: false },
      steps: [
        [() => click(), ['guard', 'guard', 'page']],
        [
          async () => {
            await userEvent.keyboard('{Escape}')
            await sleep()
          },
          [],
        ],
      ],
    },
  ]
  for (const script of scripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BaseDialog {...script.popup} />)).toEqual(
        expected(script),
      )
      expect(
        await outcome(script, <Harness kind="dialog" {...script.popup} />),
      ).toEqual(expected(script))
    })
  }
})

describe('the known edge: our counts and Base UI’s are apart (UI-701)', () => {
  it('a consumer’s Base UI Popover in our popup takes off our mark on the page as it closes', async () => {
    render(
      <div data-testid="app">
        <Harness kind="popover" modal={false} nested="base" />
      </div>,
    )
    await click()
    await click('nested-')
    expect(markedElements()).toEqual(['page', 'positioner'])

    // Its trigger again: Escape with focus on our popup itself would close
    // ours too (a Base UI popup isn't in the layer stack; UI-699)
    await click('nested-')

    expect(popupOpen()).toBe(true)
    // Base UI's count of the page reached 0: it took the mark off
    expect(markedElements()).toEqual([])
  })
})

describe('the marker for a popup portaled into an iframe a commit late', () => {
  it('marks the iframe’s page, not the trigger’s', async () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const frameDocument = frame.contentDocument as Document
    const framePage = frameDocument.createElement('div')
    framePage.setAttribute('data-testid', 'frame-page')
    frameDocument.body.append(framePage)
    const run = async (popup: React.ReactNode) => {
      const view = render(<div data-testid="app">{popup}</div>)
      await click()
      const result = {
        open: frameDocument.querySelector('[data-testid$="-popup"]') !== null,
        page: markedElements(),
        frame: markedElements(frameDocument),
      }
      view.unmount()
      view.container.remove()
      return result
    }
    const expected = { open: true, page: [], frame: ['frame-page'] }

    expect(
      await run(
        <Popover.Root modal={false}>
          <Popover.Trigger>trigger</Popover.Trigger>
          <Popover.Portal container={frameDocument.body}>
            <Popover.Positioner>
              <Popover.Popup data-testid="base-popup">popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>,
      ),
    ).toEqual(expected)
    expect(
      await run(
        <Harness
          kind="popover"
          modal={false}
          portalInto={() => frameDocument.body}
          lateContainer
        />,
      ),
    ).toEqual(expected)
    frame.remove()
  })
})

describe('a popup portaled into a shadow root', () => {
  it('stays open as its trigger’s click moves focus into it (the host, retargeted)', async () => {
    const host = document.body.appendChild(document.createElement('div'))
    const shadowRoot = host.attachShadow({ mode: 'open' })
    const run = async (popup: React.ReactNode) => {
      const view = render(popup)
      await click()
      const result = {
        open: shadowRoot.querySelector('[data-testid$="-popup"]') !== null,
        focusInside: shadowRoot.activeElement !== null,
      }
      view.unmount()
      view.container.remove()
      return result
    }
    const expected = { open: true, focusInside: true }

    expect(
      await run(
        <Popover.Root modal={false}>
          <Popover.Trigger>trigger</Popover.Trigger>
          <Popover.Portal container={shadowRoot}>
            <Popover.Positioner>
              <Popover.Popup data-testid="base-popup">popup</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>,
      ),
    ).toEqual(expected)
    expect(
      await run(
        <Harness kind="popover" modal={false} portalInto={() => shadowRoot} />,
      ),
    ).toEqual(expected)
    host.remove()
  })
})

describe('the marker and marks already there', () => {
  it('leaves a mark it didn’t put on, and takes off its own, passing over scripts', async () => {
    const script = document.body.appendChild(document.createElement('script'))
    const other = document.body.appendChild(document.createElement('div'))
    const { container } = render(<Harness kind="popover" modal={false} />)
    container.setAttribute('data-base-ui-inert', '')
    await click()
    expect(other).toHaveAttribute('data-base-ui-inert')
    expect(script).not.toHaveAttribute('data-base-ui-inert')

    await userEvent.keyboard('{Escape}')
    await sleep()

    expect(popupOpen()).toBe(false)
    expect(container).toHaveAttribute('data-base-ui-inert')
    expect(other).not.toHaveAttribute('data-base-ui-inert')
    other.remove()
    script.remove()
  })
})

describe('domLayerEnvironment.nestedPortals', () => {
  it('finds the portals nested in the one holding the element, and none for a marker on the page itself', () => {
    const outer = document.body.appendChild(document.createElement('div'))
    outer.setAttribute(LAYER_PORTAL, '')
    const positioner = outer.appendChild(document.createElement('div'))
    const kept = outer.appendChild(document.createElement('div'))
    kept.setAttribute('data-base-ui-portal', '')
    const elsewhere = document.body.appendChild(document.createElement('div'))
    elsewhere.setAttribute(LAYER_PORTAL, '')
    const loose = document.body.appendChild(document.createElement('div'))
    const environment = domLayerEnvironment(document)

    expect(environment.nestedPortals(positioner)).toEqual([kept])
    expect(environment.nestedPortals(loose)).toEqual([])
    // A stray marker on the body: still none, not every portal on the page
    document.body.setAttribute(LAYER_PORTAL, '')
    expect(environment.nestedPortals(loose)).toEqual([])
    expect(environment.nestedPortals(positioner)).toEqual([kept])

    document.body.removeAttribute(LAYER_PORTAL)
    for (const element of [outer, elsewhere, loose]) element.remove()
  })
})
