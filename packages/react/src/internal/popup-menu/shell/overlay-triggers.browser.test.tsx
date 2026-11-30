import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../../test/browser.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot } from './overlay-root.js'
import { OverlayTrigger } from './overlay-trigger.js'

// ============================================================================
// A root's triggers (UI-782) against Base UI's popover: several triggers by
// id, each with its payload, the root's `triggerId` (controlled, and its
// default) and its payload `children`. The same page, the same script; Base
// UI's premise is asserted first, then ours must match it whole: what's
// open, what it shows, which trigger it's placed against, where focus is,
// each trigger's ARIA, and the open changes asked for.
// ============================================================================

interface Scene {
  /** The root's `open` and `triggerId` are the page's state. */
  controlled?: boolean
  defaultOpen?: boolean
  defaultTriggerId?: string
  /** Just the first trigger. */
  single?: boolean
  /** Both triggers open on hover, at once. */
  hover?: boolean
  /** No trigger on the page until a script shows them. */
  triggersLater?: boolean
  /** A popover nested in its popup. */
  nested?: boolean
}

let changes: string[] = []

/** What a script sets on the page as it runs. */
interface PageState {
  open: boolean
  triggerId: string | null
  /** The second trigger's payload. */
  secondPayload: string
  /** Whether the second trigger is on the page. */
  second: boolean
  /** Whether the triggers are on the page at all. */
  triggers: boolean
}
let setPage: ((changes: Partial<PageState>) => void) | null = null

function usePage(scene: Scene) {
  const [page, setState] = React.useState<PageState>({
    open: false,
    triggerId: null,
    secondPayload: 'second payload',
    second: !scene.single,
    triggers: !scene.triggersLater,
  })
  React.useEffect(() => {
    setPage = (next) => setState((current) => ({ ...current, ...next }))
    return () => {
      setPage = null
    }
  }, [])
  const root = {
    ...(scene.controlled
      ? { open: page.open, triggerId: page.triggerId }
      : {
          defaultOpen: scene.defaultOpen,
          defaultTriggerId: scene.defaultTriggerId,
        }),
    onOpenChange: (
      open: boolean,
      details: { reason: string; trigger?: Element | undefined },
    ) => {
      changes.push(`${open} ${details.reason} ${details.trigger?.id ?? '-'}`)
      if (scene.controlled) {
        setState((current) => ({
          ...current,
          open,
          triggerId: details.trigger?.id ?? null,
        }))
      }
    },
  }
  return { page, root }
}

const hoverOf = (scene: Scene) =>
  scene.hover ? { openOnHover: true, delay: 0 } : {}

const content = ({ payload }: { payload: unknown }) => (
  <>
    <span data-testid="payload">{String(payload ?? 'none')}</span>
    <button type="button">inside</button>
  </>
)

function Row(props: { page: PageState; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 120, padding: '100px 20px' }}>
      <button type="button" data-testid="before">
        before
      </button>
      {props.page.triggers && props.children}
    </div>
  )
}

/** A popover nested in the popup: its own trigger, and a button inside. */
function NestedBase() {
  return (
    <Popover.Root>
      <Popover.Trigger id="nested-trigger">nested trigger</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="nested-popup">
            <button type="button" id="nested-inside">
              nested inside
            </button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function NestedOurs() {
  return (
    <OverlayRoot>
      <OverlayTrigger id="nested-trigger">nested trigger</OverlayTrigger>
      <OverlayPortal>
        <OverlayPositioner>
          <OverlayPopup data-testid="nested-popup">
            <button type="button" id="nested-inside">
              nested inside
            </button>
          </OverlayPopup>
        </OverlayPositioner>
      </OverlayPortal>
    </OverlayRoot>
  )
}

function Base(props: { scene: Scene }) {
  const { page, root } = usePage(props.scene)
  return (
    <Popover.Root {...root}>
      <Row page={page}>
        <Popover.Trigger
          id="first"
          payload="first payload"
          {...hoverOf(props.scene)}
        >
          first
        </Popover.Trigger>
        {page.second && (
          <Popover.Trigger
            id="second"
            payload={page.secondPayload}
            {...hoverOf(props.scene)}
          >
            second
          </Popover.Trigger>
        )}
      </Row>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup data-testid="popup">
            {content({ payload: undefined })}
            {props.scene.nested && <NestedBase />}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Ours(props: { scene: Scene }) {
  const { page, root } = usePage(props.scene)
  return (
    <OverlayRoot {...root}>
      <Row page={page}>
        <OverlayTrigger
          id="first"
          payload="first payload"
          {...hoverOf(props.scene)}
        >
          first
        </OverlayTrigger>
        {page.second && (
          <OverlayTrigger
            id="second"
            payload={page.secondPayload}
            {...hoverOf(props.scene)}
          >
            second
          </OverlayTrigger>
        )}
      </Row>
      <OverlayPortal>
        <OverlayPositioner>
          <OverlayPopup data-testid="popup">
            {content({ payload: undefined })}
            {props.scene.nested && <NestedOurs />}
          </OverlayPopup>
        </OverlayPositioner>
      </OverlayPortal>
    </OverlayRoot>
  )
}

// The root's `children` a function of its payload
function BaseWithPayload(props: { scene: Scene }) {
  const { page, root } = usePage(props.scene)
  return (
    <Popover.Root {...root}>
      {({ payload }) => (
        <>
          <Row page={page}>
            <Popover.Trigger
              id="first"
              payload="first payload"
              {...hoverOf(props.scene)}
            >
              first
            </Popover.Trigger>
            {page.second && (
              <Popover.Trigger
                id="second"
                payload={page.secondPayload}
                {...hoverOf(props.scene)}
              >
                second
              </Popover.Trigger>
            )}
          </Row>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">
                {content({ payload })}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </>
      )}
    </Popover.Root>
  )
}

function OursWithPayload(props: { scene: Scene }) {
  const { page, root } = usePage(props.scene)
  return (
    <OverlayRoot {...root}>
      {({ payload }) => (
        <>
          <Row page={page}>
            <OverlayTrigger
              id="first"
              payload="first payload"
              {...hoverOf(props.scene)}
            >
              first
            </OverlayTrigger>
            {page.second && (
              <OverlayTrigger
                id="second"
                payload={page.secondPayload}
                {...hoverOf(props.scene)}
              >
                second
              </OverlayTrigger>
            )}
          </Row>
          <OverlayPortal>
            <OverlayPositioner>
              <OverlayPopup data-testid="popup">
                {content({ payload })}
              </OverlayPopup>
            </OverlayPositioner>
          </OverlayPortal>
        </>
      )}
    </OverlayRoot>
  )
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

const triggerOf = (id: string) => document.getElementById(id)
const popupElement = () =>
  document.querySelector<HTMLElement>('[data-testid="popup"]')

/** A trigger's ARIA and data attributes, `gone` once it's off the page. */
function triggerSample(id: string) {
  const element = triggerOf(id)
  if (!element) return 'gone'
  const popup = popupElement()
  const controls = element.getAttribute('aria-controls')
  return {
    'aria-expanded': element.getAttribute('aria-expanded'),
    // The popup's id, or another
    'aria-controls':
      controls === null ? null : controls === popup?.id ? 'popup' : 'other',
    'data-popup-open': element.getAttribute('data-popup-open'),
    'data-pressed': element.getAttribute('data-pressed'),
  }
}

/** The trigger the popup sits under: the nearest, by their centres. */
function placedUnder(): string | null {
  const popup = popupElement()
  if (!popup) return null
  const rect = popup.getBoundingClientRect()
  const centre = rect.left + rect.width / 2
  let nearest: [string, number] | null = null
  for (const id of ['first', 'second']) {
    const element = triggerOf(id)
    if (!element) continue
    const own = element.getBoundingClientRect()
    const distance = Math.abs(own.left + own.width / 2 - centre)
    if (!nearest || distance < nearest[1]) nearest = [id, distance]
  }
  return nearest?.[0] ?? null
}

function describeFocus(): string {
  const active = document.activeElement
  if (!active || active === document.body) return 'body'
  if (active.id) return active.id
  return active.textContent ?? active.tagName
}

function sample() {
  const popup = popupElement()
  const nested = document.querySelector('[data-testid="nested-popup"]')
  return {
    nested: nested
      ? nested.hasAttribute('data-open')
        ? 'open'
        : 'closed'
      : 'unmounted',
    popup: popup
      ? popup.hasAttribute('data-open')
        ? 'open'
        : 'closed'
      : 'unmounted',
    payload:
      document.querySelector('[data-testid="payload"]')?.textContent ?? null,
    placedUnder: placedUnder(),
    focus: describeFocus(),
    first: triggerSample('first'),
    second: triggerSample('second'),
  }
}

type Sample = ReturnType<typeof sample>
type Step = readonly [string, () => Promise<void> | void]

interface Script {
  readonly name: string
  readonly scene?: Scene
  /** The root's `children` a function of the payload. */
  readonly payloadChildren?: boolean
  readonly steps: readonly Step[]
  readonly premise: (base: Result) => void
}

interface Result {
  readonly samples: readonly (readonly [string, Sample])[]
  readonly changes: readonly string[]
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

async function run(
  Popover: React.ComponentType<{ scene: Scene }>,
  script: Script,
): Promise<Result> {
  changes = []
  // The pointer the last run left over a trigger goes first
  await resetBrowserPointer()
  const view = render(<Popover scene={script.scene ?? {}} />)
  await settle()
  const samples: [string, Sample][] = [['rendered', sample()]]
  for (const [name, step] of script.steps) {
    await step()
    await settle()
    samples.push([name, sample()])
  }
  view.unmount()
  await settle()
  return { samples, changes: [...changes] }
}

const at = (result: Result, name: string): Sample => {
  const found = result.samples.find(([step]) => step === name)
  if (!found) throw new Error(`no step ${name}`)
  return found[1]
}

const click = (id: string): Step => [
  `${id} clicked`,
  () => userEvent.click(triggerOf(id) as Element),
]
const press = (name: string, key: string): Step => [
  name,
  () => userEvent.keyboard(key),
]
const set = (name: string, changes: Partial<PageState>): Step => [
  name,
  () =>
    act(() => {
      setPage?.(changes)
    }),
]

const OPEN = { 'aria-expanded': 'true', 'aria-controls': 'popup' }
const CLOSED = { 'aria-expanded': 'false', 'aria-controls': null }

const scripts: Script[] = [
  {
    name: 'moves the popup and its payload between triggers, each with its own ARIA',
    payloadChildren: true,
    steps: [click('first'), click('second'), click('second')],
    premise: (base) => {
      expect(at(base, 'first clicked')).toMatchObject({
        popup: 'open',
        payload: 'first payload',
        placedUnder: 'first',
        first: { ...OPEN, 'data-pressed': '' },
        second: CLOSED,
      })
      expect(at(base, 'second clicked')).toMatchObject({
        popup: 'open',
        payload: 'second payload',
        placedUnder: 'second',
        first: CLOSED,
        second: OPEN,
      })
      expect(base.samples.at(-1)?.[1].popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press first',
        'true trigger-press second',
        'false trigger-press second',
      ])
    },
  },
  {
    name: 'a hover moves it, and its payload, from trigger to trigger',
    scene: { hover: true },
    payloadChildren: true,
    steps: [
      ['first hovered', () => userEvent.hover(triggerOf('first') as Element)],
      ['second hovered', () => userEvent.hover(triggerOf('second') as Element)],
    ],
    premise: (base) => {
      expect(at(base, 'first hovered')).toMatchObject({
        popup: 'open',
        payload: 'first payload',
        placedUnder: 'first',
        first: OPEN,
      })
      expect(at(base, 'second hovered')).toMatchObject({
        popup: 'open',
        payload: 'second payload',
        placedUnder: 'second',
        first: CLOSED,
        second: OPEN,
      })
    },
  },
  {
    name: 'follows a payload that changes while it’s open from its trigger',
    payloadChildren: true,
    steps: [
      click('second'),
      set('payload changed', { secondPayload: 'new payload' }),
    ],
    premise: (base) => {
      expect(at(base, 'payload changed').payload).toBe('new payload')
    },
  },
  {
    name: 'a controlled `triggerId`: opens from the trigger it names, and follows it',
    scene: { controlled: true },
    payloadChildren: true,
    steps: [
      set('opened from the second', { open: true, triggerId: 'second' }),
      set('moved to the first', { triggerId: 'first' }),
      press('Escape', '{Escape}'),
    ],
    premise: (base) => {
      expect(at(base, 'opened from the second')).toMatchObject({
        popup: 'open',
        payload: 'second payload',
        placedUnder: 'second',
        first: CLOSED,
        second: OPEN,
      })
      expect(at(base, 'moved to the first')).toMatchObject({
        popup: 'open',
        payload: 'first payload',
        placedUnder: 'first',
        first: OPEN,
        second: CLOSED,
        // Base UI's focus manager returns focus to the trigger it was open
        // from as its trigger moves
        focus: 'second',
      })
      expect(at(base, 'Escape').popup).toBe('unmounted')
    },
  },
  {
    name: 'a controlled `triggerId` moving with focus in a popover nested in it: focus returns to the trigger it was open from',
    scene: { controlled: true, nested: true },
    steps: [
      set('opened from the second', { open: true, triggerId: 'second' }),
      click('nested-trigger'),
      set('moved to the first', { triggerId: 'first' }),
    ],
    premise: (base) => {
      expect(at(base, 'nested-trigger clicked')).toMatchObject({
        nested: 'open',
        focus: 'nested-inside',
      })
      expect(at(base, 'moved to the first')).toMatchObject({
        popup: 'open',
        placedUnder: 'first',
        focus: 'second',
      })
    },
  },
  {
    name: 'a controlled `open` with no trigger: none of two triggers is its own',
    scene: { controlled: true },
    payloadChildren: true,
    steps: [set('opened', { open: true })],
    premise: (base) => {
      expect(at(base, 'opened')).toMatchObject({
        popup: 'open',
        payload: 'none',
        first: CLOSED,
        second: CLOSED,
      })
    },
  },
  {
    name: 'a controlled `open` with no trigger and one trigger: that one’s',
    scene: { controlled: true, single: true },
    payloadChildren: true,
    steps: [set('opened', { open: true })],
    premise: (base) => {
      expect(at(base, 'opened')).toMatchObject({
        popup: 'open',
        payload: 'first payload',
        placedUnder: 'first',
        first: OPEN,
      })
    },
  },
  {
    name: 'open from no trigger, its triggers mounting after: the first to register is its own',
    scene: { controlled: true, triggersLater: true },
    payloadChildren: true,
    steps: [
      set('opened', { open: true }),
      set('triggers shown', { triggers: true }),
    ],
    premise: (base) => {
      expect(at(base, 'triggers shown')).toMatchObject({
        popup: 'open',
        payload: 'first payload',
        placedUnder: 'first',
        first: OPEN,
        second: CLOSED,
      })
    },
  },
  {
    name: '`defaultTriggerId` with `defaultOpen`: open from that trigger at first',
    scene: { defaultOpen: true, defaultTriggerId: 'second' },
    payloadChildren: true,
    steps: [press('Escape', '{Escape}')],
    premise: (base) => {
      expect(at(base, 'rendered')).toMatchObject({
        popup: 'open',
        payload: 'second payload',
        placedUnder: 'second',
        first: CLOSED,
        second: OPEN,
      })
    },
  },
  {
    name: 'focus returns to the trigger it’s open from, after a move to another and the keyboard',
    steps: [
      click('first'),
      click('second'),
      press('Escape', '{Escape}'),
      [
        'first by the keyboard',
        async () => {
          await act(() => triggerOf('first')?.focus())
          await userEvent.keyboard('{Enter}')
        },
      ],
      press('Escape again', '{Escape}'),
    ],
    premise: (base) => {
      // A click on another trigger leaves focus on it
      expect(at(base, 'second clicked').focus).toBe('second')
      expect(at(base, 'Escape').focus).toBe('second')
      expect(at(base, 'first by the keyboard')).toMatchObject({
        popup: 'open',
        focus: 'inside',
        first: OPEN,
      })
      expect(at(base, 'Escape again').focus).toBe('first')
    },
  },
  {
    name: 'the trigger it’s open from unmounting: it stays open, no other trigger takes it',
    payloadChildren: true,
    steps: [
      click('second'),
      set('second gone', { second: false }),
      press('Escape', '{Escape}'),
      click('first'),
    ],
    premise: (base) => {
      expect(at(base, 'second gone')).toMatchObject({
        popup: 'open',
        payload: 'second payload',
        first: CLOSED,
        second: 'gone',
      })
      expect(at(base, 'first clicked')).toMatchObject({
        popup: 'open',
        payload: 'first payload',
        first: OPEN,
      })
    },
  },
]

describe('our root’s triggers against Base UI’s', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      const [BaseUI, Our] = script.payloadChildren
        ? [BaseWithPayload, OursWithPayload]
        : [Base, Ours]
      const base = await run(BaseUI, script)
      script.premise(base)
      expect(await run(Our, script)).toEqual(base)
    })
  }

  it('renders its `children` as given, its payload unused', async () => {
    const shown: string[] = []
    for (const Popover of [Base, Ours]) {
      const view = render(<Popover scene={{ defaultOpen: true }} />)
      await settle()
      shown.push(popupElement()?.textContent ?? 'none')
      view.unmount()
    }
    expect(shown[0]).toBe('noneinside')
    expect(shown).toEqual([shown[0], shown[0]])
    expect(screen.queryByTestId('popup')).toBeNull()
  })
})
