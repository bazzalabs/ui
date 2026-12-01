import { Dialog } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import type { ItemDef } from '../../internal/popup-menu/data-first/types.js'
import {
  hiddenElements,
  markedElements,
  scrollLocked,
} from '../../internal/popup-menu/layer/test-helpers.js'
import { createVanillaQueryLoader } from '../../loaders/vanilla.js'
import { SuggestionMenu } from '../index.js'

// ============================================================================
// SuggestionMenu on our own popup layer (UI-795), against the SuggestionMenu
// it was on Base UI's popover, pinned whole before the switch (UI-778).
// Each script runs on the SuggestionMenu: its changes from that one first
// (`flips`, each asserted, then put back as it was), then the facts of the
// old one it asserts (`premise`), then its result whole, one line per step
// (the snapshot). A render that throws is caught (`thrown`).
//
// THE SNAPSHOT IS THE OLD SUGGESTIONMENU'S: on Base UI's popover, recorded
// through UI-778's seam before the switch, and it can't be recorded again.
// Never update it with `-u`: a mismatch is a change of behaviour to fix, or
// a flip to assert apart (`flips`) and list in the changeset.
// `own-layer.snapshot.test.ts` fails if it's rewritten.
// ============================================================================

interface Scene {
  /**
   * The host: a textarea with a text trigger (`@`, the default), an input
   * the page drives through the handle (`update()`, `close()`), its React
   * `onKeyDown` forwarded, or a contenteditable driven the same way, its
   * native `keydown` forwarded.
   */
  host?: 'trigger' | 'input' | 'editable'
  /** The Root's `open`, following its `onOpenChange`. */
  controlled?: boolean
  /** Open from the start (`defaultOpen`). */
  defaultOpen?: boolean
  noResults?: 'close'
  /** A loader's rows (`asyncContent`), answered as `settle()` starts. */
  async?: boolean
  /** An input in the popup, below its List. */
  popupField?: boolean
  /** A `<label>` in the popup for the page's `ext` input. */
  popupLabel?: boolean
  /** Inside an open, non-modal Base UI Dialog. */
  inDialog?: boolean
  /** The host inside an open DropdownMenu's popup. */
  inMenu?: boolean
  /**
   * With `inMenu`: only the host in the menu's popup, its SuggestionMenu
   * Root outside it (an app's, through its handle).
   */
  rootOutside?: boolean
  /** The host inside a shadow root. */
  shadow?: boolean
  /** A second menu (`second-…`) with a host of its own. */
  second?: boolean
  /** In Base UI's `DirectionProvider`, right to left. */
  rtl?: boolean
  /**
   * The host near the viewport's bottom edge: its rows don't fit below it,
   * one row does.
   */
  nearBottom?: boolean
  /** The host in a container that scrolls. */
  scroller?: boolean
  /** The Positioner's side. */
  side?: 'top' | 'inline-end'
  /** The popup fades out as it closes (a CSS transition on its opacity). */
  exit?: boolean
  /** Its portal kept mounted, with `onOpenChangeComplete` recorded. */
  keepMounted?: boolean
}

type Handle = SuggestionMenu.Handle<SuggestionMenu.TextTriggerMatch>

const PEOPLE = ['Alice', 'Alan', 'Bob', 'Carol']

/** Each run's handles, by prefix, and the detach of an input host. */
let handles: Record<string, Handle> = {}
let detachers: Record<string, (() => void) | null> = {}
/** The shadow roots a run renders a host in (`byTestId` looks in them). */
const shadowRoots = new Set<ShadowRoot>()
let changes: string[] = []
let thrown: string | null = null

const record = (name: string) => (open: boolean, details: { reason: string }) =>
  changes.push(`${name}: ${open} ${details.reason}`)

/** A row: picked, it replaces the text the trigger matched. */
function person(prefix: string, name: string): ItemDef {
  return {
    kind: 'item',
    value: name,
    onSelect: () => {
      changes.push(`${prefix}picked: ${name}`)
      const menu = handles[prefix]
      const field = menu?.host as HTMLTextAreaElement | null
      const match = menu?.payload
      if (!field || !match || !('from' in match)) return
      field.setRangeText(`@${name} `, match.from, match.to, 'end')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    },
    render: ({ props }) => (
      <SuggestionMenu.Item
        {...props}
        data-testid={`${prefix}${name}`}
        style={ROW_STYLE}
      >
        {name}
      </SuggestionMenu.Item>
    ),
  }
}

function Rows() {
  const { nodes, renderNode } = SuggestionMenu.useDataList()
  return <>{nodes.map(renderNode)}</>
}

/** The async loader's answers, given by `settle()`. */
const pendingAnswers: Array<() => void> = []

function useAsyncContent(on: boolean | undefined) {
  const [loader] = React.useState(() =>
    createVanillaQueryLoader({
      fetcher: (query: string) =>
        new Promise<ItemDef[]>((resolve) => {
          pendingAnswers.push(() => resolve([person('', `Found-${query}`)]))
        }),
      debounce: 0,
      minQueryLength: 0,
    }),
  )
  return on ? { asyncContent: loader } : {}
}

const ROW_STYLE: React.CSSProperties = { height: 30, lineHeight: '30px' }
const HOST_STYLE: React.CSSProperties = {
  width: 180,
  height: 30,
  boxSizing: 'border-box',
  font: '14px monospace',
}

/** A caret at `x` along the host, as a handle's `anchor`. */
const caretAt = (prefix: string, x: number) => () => {
  const host = byTestId(`${prefix}host`)
  if (!host) return null
  const rect = host.getBoundingClientRect()
  return new DOMRect(rect.left + x, rect.top + 4, 1, rect.height - 8)
}

/** Catches what a render throws. */
class Boundary extends React.Component<
  { children: React.ReactNode },
  { error: string | null }
> {
  override state = { error: null as string | null }
  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
  override componentDidCatch(error: unknown) {
    thrown = error instanceof Error ? error.message : String(error)
  }
  override render() {
    return this.state.error ? null : this.props.children
  }
}

/** A textarea the text trigger watches. */
function TriggerHost(props: { prefix: string; place: React.CSSProperties }) {
  const ref = SuggestionMenu.useTextTrigger(handles[props.prefix] as Handle, {
    triggers: [{ char: '@' }],
  })
  return (
    <textarea
      data-testid={`${props.prefix}host`}
      aria-label="Message"
      ref={ref}
      style={{ ...HOST_STYLE, ...props.place }}
    />
  )
}

/** An input the page drives through the handle, its keys forwarded. */
function InputHost(props: { prefix: string; place: React.CSSProperties }) {
  const { prefix } = props
  const ref = React.useRef<HTMLInputElement | null>(null)
  React.useLayoutEffect(() => {
    const menu = handles[prefix] as Handle
    detachers[prefix] = ref.current ? menu.attach(ref.current) : null
    return () => detachers[prefix]?.()
  }, [prefix])
  return (
    <input
      data-testid={`${prefix}host`}
      aria-label="Search"
      ref={ref}
      onKeyDown={(event) => {
        handles[prefix]?.handleKeyDown(event)
      }}
      style={{ ...HOST_STYLE, ...props.place }}
    />
  )
}

/** A contenteditable the page drives, its native `keydown` forwarded. */
function EditableHost(props: { prefix: string; place: React.CSSProperties }) {
  const { prefix } = props
  const ref = React.useRef<HTMLDivElement | null>(null)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return undefined
    const menu = handles[prefix] as Handle
    const onKeyDown = (event: KeyboardEvent) => {
      menu.handleKeyDown(event)
    }
    element.addEventListener('keydown', onKeyDown)
    detachers[prefix] = menu.attach(element)
    return () => {
      element.removeEventListener('keydown', onKeyDown)
      detachers[prefix]?.()
    }
  }, [prefix])
  return (
    // biome-ignore lint/a11y/useSemanticElements: a rich-text editor's contenteditable host, the case it pins
    <div
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Note"
      tabIndex={0}
      data-testid={`${prefix}host`}
      ref={ref}
      style={{ ...HOST_STYLE, ...props.place }}
    />
  )
}

/** Its children in a shadow root of its own. */
function ShadowHost(props: { children: React.ReactNode }) {
  const [root, setRoot] = React.useState<ShadowRoot | null>(null)
  const ref = React.useCallback((element: HTMLDivElement | null) => {
    if (!element || element.shadowRoot) return
    const shadow = element.attachShadow({ mode: 'open' })
    shadowRoots.add(shadow)
    setRoot(shadow)
  }, [])
  return (
    <div data-testid="shadow-host" ref={ref}>
      {root && createPortal(props.children, root)}
    </div>
  )
}

function MenuOn(props: {
  scene: Scene
  prefix?: string
  /** Its host or its Root alone; both, left out. */
  part?: 'host' | 'root'
}) {
  const { scene, prefix = '' } = props
  const id = (name: string) => `${prefix}${name}`
  const [open, setOpen] = React.useState(false)
  const asyncContent = useAsyncContent(scene.async && !prefix)
  // Near the bottom: every row doesn't fit below the caret, one does
  const top = scene.nearBottom ? 780 : prefix ? 560 : 300
  const left = scene.rtl ? 214 : 40
  const placed: React.CSSProperties =
    scene.inMenu || scene.inDialog || scene.scroller
      ? {}
      : { position: 'fixed', top, left }
  const Host =
    scene.host === 'input'
      ? InputHost
      : scene.host === 'editable'
        ? EditableHost
        : TriggerHost
  let host: React.ReactNode = <Host prefix={prefix} place={placed} />
  if (scene.shadow && !prefix) host = <ShadowHost>{host}</ShadowHost>
  if (scene.scroller && !prefix) {
    host = (
      <div
        data-testid="scroller"
        style={{
          position: 'fixed',
          top: 280,
          left: 40,
          width: 220,
          height: 120,
          overflowY: 'auto',
        }}
      >
        <div style={{ height: 40 }} />
        {host}
        <div style={{ height: 400 }} />
      </div>
    )
  }
  const content = (scene.async && !prefix ? [] : PEOPLE).map((name) =>
    person(prefix, name),
  )
  const menu = (
    <SuggestionMenu.Root
      handle={handles[prefix] as Handle}
      {...(scene.noResults ? { noResults: scene.noResults } : {})}
      {...(scene.defaultOpen ? { defaultOpen: true } : {})}
      {...(scene.controlled
        ? {
            open,
            onOpenChange: (
              next: boolean,
              details: SuggestionMenu.Root.ChangeEventDetails,
            ) => {
              record('root')(next, details)
              setOpen(next)
            },
          }
        : { onOpenChange: record(prefix ? 'second' : 'root') })}
      {...(scene.keepMounted
        ? {
            onOpenChangeComplete: (done: boolean) =>
              changes.push(`complete: ${done}`),
          }
        : {})}
    >
      <SuggestionMenu.Portal
        {...(scene.keepMounted ? { keepMounted: true } : {})}
      >
        <SuggestionMenu.Positioner
          data-testid={id('positioner')}
          {...(scene.side ? { side: scene.side } : {})}
        >
          <SuggestionMenu.Popup
            data-testid={id('popup')}
            style={{
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'var(--available-height)',
              width: 160,
            }}
          >
            <div data-testid={id('note')} style={{ height: 24 }}>
              People
            </div>
            <SuggestionMenu.Surface content={content} {...asyncContent}>
              <SuggestionMenu.List data-testid={id('list')}>
                <Rows />
                <SuggestionMenu.Empty data-testid={id('empty')}>
                  Nobody
                </SuggestionMenu.Empty>
              </SuggestionMenu.List>
            </SuggestionMenu.Surface>
            {scene.popupField && !prefix && (
              <input
                data-testid="popup-field"
                aria-label="Note"
                style={{ height: 30, boxSizing: 'border-box' }}
              />
            )}
            {scene.popupLabel && !prefix && (
              <label
                htmlFor="ext"
                data-testid="popup-label"
                style={{ display: 'block', height: 30 }}
              >
                name
              </label>
            )}
          </SuggestionMenu.Popup>
        </SuggestionMenu.Positioner>
      </SuggestionMenu.Portal>
    </SuggestionMenu.Root>
  )
  if (props.part === 'host') return host
  if (props.part === 'root') return menu
  return (
    <>
      {host}
      {menu}
    </>
  )
}

function Version(props: { scene: Scene }) {
  const { scene } = props
  let menu = (
    <MenuOn scene={scene} {...(scene.rootOutside ? { part: 'host' } : {})} />
  )
  if (scene.inDialog) {
    menu = (
      <Dialog.Root defaultOpen modal={false} onOpenChange={record('dialog')}>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="dialog"
            style={{
              position: 'fixed',
              top: 560,
              left: 200,
              width: 200,
              height: 150,
            }}
          >
            <div data-testid="dialog-body" style={{ height: 60 }}>
              dialog
            </div>
            {menu}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }
  if (scene.inMenu) {
    menu = (
      <DropdownMenu.Root
        defaultOpen
        modal={false}
        onOpenChange={record('menu')}
      >
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup
              data-testid="menu"
              style={{
                position: 'fixed',
                top: 560,
                left: 200,
                width: 200,
                height: 110,
              }}
            >
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item data-testid="menu-row">
                    menu row
                  </DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              {menu}
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }
  const page = (
    <div data-testid="app" style={{ height: 3000 }}>
      {scene.exit && (
        <style>{`
          [data-testid="popup"] { transition: opacity 400ms linear; }
          [data-testid="popup"][data-ending-style] { opacity: 0; }
        `}</style>
      )}
      <button
        type="button"
        data-testid="before"
        style={{ position: 'fixed', top: 10, left: 10 }}
      >
        before
      </button>
      {menu}
      {scene.rootOutside && <MenuOn scene={scene} part="root" />}
      {scene.second && (
        <MenuOn
          scene={{ host: scene.host, defaultOpen: scene.defaultOpen }}
          prefix="second-"
        />
      )}
      <button
        type="button"
        data-testid="after"
        style={{ position: 'fixed', top: 700, left: 10 }}
      >
        after
      </button>
      <button
        type="button"
        data-testid="outside"
        style={{
          position: 'fixed',
          top: 760,
          left: 250,
          width: 100,
          height: 30,
        }}
      >
        outside
      </button>
      {scene.popupLabel && (
        <input
          id="ext"
          data-testid="ext"
          aria-label="External"
          style={{ position: 'fixed', top: 640, left: 250, width: 100 }}
        />
      )}
    </div>
  )
  return (
    <Boundary>
      {scene.rtl ? (
        <DirectionProvider direction="rtl">{page}</DirectionProvider>
      ) : (
        page
      )}
    </Boundary>
  )
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

/** By test id, in the page or a shadow root of the run's. */
function byTestId(id: string): HTMLElement | null {
  const selector = `[data-testid="${id}"]`
  const found = document.querySelector<HTMLElement>(selector)
  if (found) return found
  for (const root of shadowRoots) {
    const inside = root.querySelector<HTMLElement>(selector)
    if (inside) return inside
  }
  return null
}

const rounded = (rect: DOMRect) => [
  Math.round(rect.left),
  Math.round(rect.top),
  Math.round(rect.width),
  Math.round(rect.height),
]

function popupSample(prefix = '') {
  const popup = byTestId(`${prefix}popup`)
  if (!popup) return 'unmounted'
  if (!popup.hasAttribute('data-open')) return 'closed'
  return 'open'
}

function describeFocus(): string {
  let active = document.activeElement
  // Into a shadow root: what's focused in it
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement
  }
  if (!active || active === document.body) return 'body'
  const id = active.getAttribute('data-testid')
  if (id) return id
  if (
    active.hasAttribute('data-base-ui-focus-guard') ||
    active.hasAttribute('data-layer-focus-guard')
  ) {
    return 'guard'
  }
  return active.getAttribute('role') ?? active.tagName.toLowerCase()
}

/** The host's value and what it says of the menu (ARIA). */
function hostSample(prefix = '') {
  const host = byTestId(`${prefix}host`)
  if (!host) return null
  const controls = host.getAttribute('aria-controls')
  const active = host.getAttribute('aria-activedescendant')
  return {
    value:
      'value' in host ? (host as HTMLInputElement).value : host.textContent,
    role: host.getAttribute('role'),
    expanded: host.getAttribute('aria-expanded'),
    controls:
      controls === null
        ? null
        : byTestId(`${prefix}list`)?.id === controls
          ? 'list'
          : 'other',
    activedescendant:
      active === null
        ? null
        : (document.getElementById(active)?.getAttribute('data-testid') ??
          'other'),
    autocomplete: host.getAttribute('aria-autocomplete'),
    haspopup: host.getAttribute('aria-haspopup'),
  }
}

function placementSample(prefix = '') {
  const positioner = byTestId(`${prefix}positioner`)
  const popup = byTestId(`${prefix}popup`)
  if (!positioner || !popup?.hasAttribute('data-open')) return null
  const host = byTestId(`${prefix}host`)?.getBoundingClientRect()
  const box = popup.getBoundingClientRect()
  return {
    side: positioner.getAttribute('data-side'),
    align: positioner.getAttribute('data-align'),
    popupSide: popup.getAttribute('data-side'),
    box: rounded(box),
    // Where it sits against the host (the caret is in it): from below its
    // top edge down, or from above its bottom edge up
    against: host
      ? box.top >= host.top
        ? 'below'
        : box.bottom <= host.bottom
          ? 'above'
          : 'over'
      : null,
  }
}

/** The positioner as its popup exits (`data-ending-style`). */
function leavingSample() {
  const positioner = byTestId('positioner')
  const popup = byTestId('popup')
  if (!positioner || !popup?.hasAttribute('data-ending-style')) return null
  const opacity = Number(getComputedStyle(popup).opacity)
  return {
    side: positioner.getAttribute('data-side'),
    top: Math.round(popup.getBoundingClientRect().top),
    fading: opacity > 0 && opacity < 1,
  }
}

function sample() {
  // The menu's own rows (a DropdownMenu around it has rows too)
  const list = byTestId('list')
  return {
    popup: popupSample(),
    focus: describeFocus(),
    highlighted:
      list
        ?.querySelector('[role="option"][data-highlighted]')
        ?.getAttribute('data-testid') ?? null,
    rows: [...(list?.querySelectorAll('[role="option"]') ?? [])]
      .filter((row) => row.getClientRects().length > 0)
      .map((row) => row.getAttribute('data-testid'))
      .slice(0, 4),
    empty: (byTestId('empty')?.getClientRects().length ?? 0) > 0,
    host: hostSample(),
    // Each region's text without the marker a live region carries for a
    // while (`LIVE_REGION_MARKER`, a word joiner, cleared on a timer)
    status: [...document.querySelectorAll('[role="status"]')]
      .map((region) => (region.textContent ?? '').replaceAll('\u2060', ''))
      .filter(Boolean),
    placement: placementSample(),
    leaving: leavingSample(),
    second: byTestId('second-host') ? popupSample('second-') : null,
    dialog: byTestId('dialog') ? 'open' : 'closed',
    menu: byTestId('menu') ? 'open' : 'closed',
    scrollLocked: scrollLocked(),
    marked: markedElements(),
    hidden: hiddenElements(document, { guards: false }),
    guards: hiddenElements().filter((name) => name === 'guard').length,
    thrown,
  }
}

type Sample = ReturnType<typeof sample>
type Step = readonly [string, () => Promise<unknown> | unknown]

/**
 * A change from the old SuggestionMenu, listed in the changeset: a step's
 * fields as the old one had them (`today`) and as they are now (`ours`),
 * its open changes (`step: 'changes'`), or its focus guards at every step
 * (`field: 'guards'`: the old one's popover's, four while it was open, are
 * gone).
 */
type Flip =
  | {
      readonly step: 'changes'
      readonly today: readonly string[]
      readonly ours: readonly string[]
    }
  | {
      readonly step: string
      readonly today: Partial<Sample>
      readonly ours: Partial<Sample>
    }
  | {
      readonly field: 'guards'
      readonly today: readonly number[]
      readonly ours: readonly number[]
    }

interface Script {
  readonly name: string
  readonly scene?: Scene
  readonly steps: readonly Step[]
  readonly premise: (today: Result) => void
  readonly flips?: readonly Flip[]
}

interface Result {
  readonly samples: readonly (readonly [string, Sample])[]
  readonly changes: readonly string[]
}

const transcript = (result: Result) =>
  [
    ...result.samples.map(
      ([name, sample]) => `${name}: ${JSON.stringify(sample)}`,
    ),
    `changes: ${JSON.stringify(result.changes)}`,
  ].join('\n')

const settle = async () => {
  // The loader's answers asked for so far (`pendingAnswers`), committed on
  // their own: the frames after them always see what they render
  await act(async () => {
    for (const answer of pendingAnswers.splice(0)) answer()
  })
  await act(async () => {
    for (let index = 0; index < 4; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })
}

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

/** A run's own handles (`handles`), made before it renders. */
function freshHandles() {
  handles = {
    '': SuggestionMenu.createHandle<SuggestionMenu.TextTriggerMatch>(),
    'second-': SuggestionMenu.createHandle<SuggestionMenu.TextTriggerMatch>(),
  }
  detachers = {}
  shadowRoots.clear()
}

async function run(script: Pick<Script, 'scene' | 'steps'>): Promise<Result> {
  changes = []
  thrown = null
  freshHandles()
  // A script before's, never given
  pendingAnswers.length = 0
  await resetBrowserPointer()
  const view = render(<Version scene={script.scene ?? {}} />)
  const samples: [string, Sample][] = []
  // Taken before the unmount, whose detach closes an open menu
  let changed: string[] = []
  try {
    await settle()
    for (const [name, step] of script.steps) {
      // Once a render threw (its tree gone), the steps have nothing to act on
      if (thrown === null) await step()
      await settle()
      samples.push([name, sample()])
    }
    changed = [...changes]
  } finally {
    view.unmount()
    view.container.remove()
    await settle()
  }
  return { samples, changes: changed }
}

const at = (result: Result, name: string): Sample => {
  const found = result.samples.find(([step]) => step === name)
  if (!found) throw new Error(`no step ${name}`)
  return found[1]
}

/** The host's ARIA, its menu `expanded` or not (an input's role then). */
const hostAs = (open: boolean, value: string, role: string | null = null) => ({
  value,
  role,
  expanded: role === 'combobox' ? (open ? 'true' : 'false') : null,
  controls: open ? 'list' : null,
  activedescendant: null,
  autocomplete: open ? 'list' : null,
  haspopup: open ? 'listbox' : null,
})

/** A step's fields with its popup open on every row, focus on `focus`. */
const OPEN_ROWS = (
  focus: string,
  host: ReturnType<typeof hostAs>,
  box: readonly number[],
  against = 'below',
): Partial<Sample> => ({
  popup: 'open',
  focus,
  highlighted: 'Alice',
  rows: PEOPLE,
  host,
  status: ['4 results, first: Alice'],
  placement: {
    side: 'bottom',
    align: 'start',
    popupSide: 'bottom',
    box: [...box],
    against,
  },
  marked: ['page'],
})

/** A step's fields with its popup closed, focus on `focus`. */
const CLOSED = (
  focus: string,
  host: ReturnType<typeof hostAs>,
): Partial<Sample> => ({
  popup: 'unmounted',
  focus,
  highlighted: null,
  rows: [],
  host,
  status: [],
  placement: null,
  marked: [],
})

/** Its flips asserted, then put back as the old SuggestionMenu had them. */
function asToday(result: Result, flips: readonly Flip[]): Result {
  let changes = result.changes
  const samples = result.samples.map(
    ([name, sample]) => [name, { ...sample }] as [string, Sample],
  )
  for (const flip of flips) {
    if ('field' in flip) {
      expect(
        samples.map(([, sample]) => sample.guards),
        'guards',
      ).toEqual(flip.ours)
      samples.forEach(([, sample], index) => {
        sample.guards = flip.today[index] as number
      })
      continue
    }
    if (Array.isArray(flip.ours)) {
      expect(changes, 'changes').toEqual(flip.ours)
      changes = flip.today as readonly string[]
      continue
    }
    const found = samples.find(([name]) => name === flip.step)
    if (!found) throw new Error(`no step ${flip.step}`)
    const sample = found[1] as Record<string, unknown>
    for (const [field, value] of Object.entries(flip.ours)) {
      expect(sample[field], `${flip.step} / ${field}`).toEqual(value)
      sample[field] = (flip.today as Record<string, unknown>)[field]
    }
  }
  return { samples, changes }
}

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

const MOUSE = {
  pointerType: 'mouse',
  bubbles: true,
  cancelable: true,
  isPrimary: true,
  button: 0,
  detail: 1,
}

const keys = (name: string, text: string): Step => [
  name,
  () => userEvent.keyboard(text),
]
/** A click on `id`, which must be what the pointer reaches there. */
const click = (id: string, name = `${id} clicked`): Step => [
  name,
  () => userEvent.click(byTestId(id) as Element),
]
/**
 * A press where the pointer lands at `id`'s centre: on it, or on what
 * covers it there, as the changes say.
 */
const pressAt = (id: string, name: string): Step => [
  name,
  async () => {
    const box = (byTestId(id) as Element).getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const under = document.elementFromPoint(x, y) as HTMLElement
    const on = byTestId(id)?.contains(under)
      ? id
      : (under.getAttribute('data-testid') ?? under.tagName.toLowerCase())
    changes.push(`pressed on the ${on}`)
    const rect = under.getBoundingClientRect()
    await userEvent.click(under, {
      position: { x: x - rect.left, y: y - rect.top },
    })
  },
]
const focusOn = (id: string): Step => [
  `${id} focused`,
  () => (byTestId(id) as HTMLElement).focus(),
]
const pause = (name: string, ms: number): Step => [name, () => wait(ms)]
const typed = (text: string): Step => [
  `typed ${text}`,
  () => userEvent.keyboard(text),
]
/** A click in the host, then `@` typed: the text trigger opens it. */
const opened: Step = [
  'opened',
  async () => {
    await userEvent.click(byTestId('host') as Element)
    await userEvent.keyboard('@')
  },
]
/** The page's `update()`: the query, and a caret at `x` in the host. */
const updated = (name: string, query = '', x = 10): Step => [
  name,
  () => act(() => handles['']?.update({ query, anchor: caretAt('', x) })),
]
const closedByHandle: Step = [
  'closed by its handle',
  () => act(() => handles['']?.close()),
]

// ---------------------------------------------------------------------------
// Scripts
// ---------------------------------------------------------------------------

const OPEN = 'open'

const scripts: Script[] = [
  // Opening and closing
  {
    name: 'typing @ in the host opens it, every row, the first highlighted, focus staying in the host',
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        focus: 'host',
        rows: PEOPLE,
        highlighted: 'Alice',
        host: { value: '@', controls: 'list', haspopup: 'listbox' },
      })
      expect(today.changes).toEqual(['root: true imperative-action'])
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'typing after @ filters the rows, the results announced',
    steps: [opened, typed('al')],
    premise: (today) => {
      // Carol too: the filter matches the query's letters in order
      expect(at(today, 'typed al').rows).toEqual(['Alice', 'Alan', 'Carol'])
      expect(at(today, 'typed al').status[0]).toBe('3 results, first: Alice')
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'a query with no match shows Empty; Enter then reaches the host',
    steps: [opened, typed('zz'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'typed zz')).toMatchObject({
        popup: OPEN,
        rows: [],
        empty: true,
      })
      expect(at(today, 'Enter').host?.value).toBe('@zz\n')
    },
    flips: [{ field: 'guards', today: [4, 4, 0], ours: [0, 0, 0] }],
  },
  {
    name: 'noResults="close": a query with no match closes it (no-results)',
    scene: { noResults: 'close' },
    steps: [opened, typed('zz'), typed('z')],
    premise: (today) => {
      expect(at(today, 'typed zz').popup).toBe('unmounted')
      expect(today.changes).toContain('root: false no-results')
    },
    flips: [{ field: 'guards', today: [4, 0, 0], ours: [0, 0, 0] }],
  },
  {
    name: 'deleting the @ closes it (imperative-action)',
    steps: [opened, keys('Backspace', '{Backspace}')],
    premise: (today) => {
      expect(at(today, 'Backspace').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false imperative-action')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'the handle: update() opens it, close() closes it (imperative-action)',
    scene: { host: 'input' },
    steps: [
      focusOn('host'),
      updated('updated'),
      updated('updated, al', 'al'),
      closedByHandle,
    ],
    premise: (today) => {
      expect(at(today, 'updated').popup).toBe(OPEN)
      expect(at(today, 'updated, al').rows).toEqual(['Alice', 'Alan', 'Carol'])
      expect(at(today, 'closed by its handle').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'root: false imperative-action',
      ])
    },
    flips: [{ field: 'guards', today: [0, 4, 4, 0], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'controlled: update() asks onOpenChange, which opens it; Escape asks and closes it',
    scene: { host: 'input', controlled: true },
    steps: [focusOn('host'), updated('updated'), keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'updated').popup).toBe(OPEN)
      expect(at(today, 'Escape').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'root: false escape-key',
      ])
    },
    flips: [{ field: 'guards', today: [0, 4, 0], ours: [0, 0, 0] }],
  },
  {
    name: 'defaultOpen, a host attached and no anchor: open from the start, unplaced (the page’s corner) until an update() anchors it',
    scene: { host: 'input', defaultOpen: true },
    steps: [pause('mounted', 50), updated('updated')],
    premise: (today) => {
      expect(at(today, 'mounted')).toMatchObject({
        popup: OPEN,
        placement: { box: [0, 0, 160, 144] },
      })
      expect(at(today, 'updated').placement?.against).toBe('below')
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'a host detached: update() opens it with none; a press on the old host is outside',
    scene: { host: 'input' },
    steps: [
      focusOn('host'),
      ['detached', () => act(() => detachers['']?.())],
      updated('updated'),
      click('host', 'old host clicked'),
    ],
    premise: (today) => {
      expect(at(today, 'updated').popup).toBe(OPEN)
      expect(at(today, 'old host clicked').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
    flips: [{ field: 'guards', today: [0, 0, 4, 0], ours: [0, 0, 0, 0] }],
  },

  // Keys
  {
    name: 'Escape closes it (escape-key), focus staying in the host; it stays closed until @ is typed again',
    steps: [opened, keys('Escape', '{Escape}'), typed('a'), typed(' @')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'host',
      })
      expect(at(today, 'typed a').popup).toBe('unmounted')
      expect(at(today, 'typed  @').popup).toBe(OPEN)
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'root: false escape-key',
        'root: true imperative-action',
      ])
    },
    flips: [{ field: 'guards', today: [4, 0, 0, 4], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'ArrowDown and ArrowUp move the highlight; the host’s aria-activedescendant follows',
    steps: [
      opened,
      keys('ArrowDown', '{ArrowDown}'),
      keys('ArrowUp', '{ArrowUp}'),
    ],
    premise: (today) => {
      expect(at(today, 'ArrowDown')).toMatchObject({
        highlighted: 'Alan',
        host: { activedescendant: 'Alan' },
      })
      expect(at(today, 'ArrowUp').highlighted).toBe('Alice')
    },
    flips: [{ field: 'guards', today: [4, 4, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'End, Home, Ctrl+N and Ctrl+P move the highlight',
    steps: [
      opened,
      keys('End', '{End}'),
      keys('Home', '{Home}'),
      keys('Ctrl+N', '{Control>}n{/Control}'),
      keys('Ctrl+P', '{Control>}p{/Control}'),
    ],
    premise: (today) => {
      expect(at(today, 'End').highlighted).toBe('Carol')
      expect(at(today, 'Home').highlighted).toBe('Alice')
      expect(at(today, 'Ctrl+N').highlighted).toBe('Alan')
      expect(at(today, 'Ctrl+P').highlighted).toBe('Alice')
    },
    flips: [{ field: 'guards', today: [4, 4, 4, 4, 4], ours: [0, 0, 0, 0, 0] }],
  },
  {
    name: 'Enter picks the highlighted row: the text replaced, closed (item-press), focus in the host',
    steps: [
      opened,
      typed('al'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('Enter', '{Enter}'),
    ],
    premise: (today) => {
      expect(at(today, 'Enter')).toMatchObject({
        popup: 'unmounted',
        focus: 'host',
        host: { value: '@Alan ' },
      })
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'picked: Alan',
        'root: false item-press',
      ])
    },
    flips: [{ field: 'guards', today: [4, 4, 4, 0], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'ArrowLeft stays with the host: the caret moves, the menu stays open, the activedescendant goes',
    // A letter after the @: ArrowLeft keeps the caret after the trigger
    steps: [
      opened,
      typed('a'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('ArrowLeft', '{ArrowLeft}'),
    ],
    premise: (today) => {
      expect(at(today, 'ArrowDown').host?.activedescendant).toBe('Alan')
      expect(at(today, 'ArrowLeft')).toMatchObject({
        popup: OPEN,
        host: { activedescendant: null },
      })
    },
    flips: [{ field: 'guards', today: [4, 4, 4, 4], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'Shift+ArrowDown stays with the host: the highlight doesn’t move',
    steps: [opened, keys('Shift+ArrowDown', '{Shift>}{ArrowDown}{/Shift}')],
    premise: (today) => {
      expect(at(today, 'Shift+ArrowDown').highlighted).toBe('Alice')
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'Tab from the host closes it (focus-out); today focus is lost to the body',
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
    // No focus guards around its popup: Tab goes on to the next tabbable
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      { step: 'Tab', today: { focus: 'body' }, ours: { focus: 'after' } },
    ],
  },
  {
    name: 'Shift+Tab from the host closes it (focus-out), focus on to the element before',
    steps: [opened, keys('Shift+Tab', '{Shift>}{Tab}{/Shift}')],
    premise: (today) => {
      expect(at(today, 'Shift+Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'before',
      })
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },

  {
    name: 'a driven host: ArrowDown moves the highlight, Enter picks it (item-press)',
    scene: { host: 'input' },
    steps: [
      focusOn('host'),
      updated('updated'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('Enter', '{Enter}'),
    ],
    premise: (today) => {
      expect(at(today, 'ArrowDown')).toMatchObject({
        highlighted: 'Alan',
        host: { role: 'combobox', activedescendant: 'Alan' },
      })
      expect(at(today, 'Enter')).toMatchObject({
        popup: 'unmounted',
        focus: 'host',
      })
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'picked: Alan',
        'root: false item-press',
      ])
    },
    flips: [{ field: 'guards', today: [0, 4, 4, 0], ours: [0, 0, 0, 0] }],
  },

  // A contenteditable host
  {
    name: 'a contenteditable host: update() opens it, ArrowDown and Enter pick a row; its ARIA a textbox’s',
    scene: { host: 'editable' },
    steps: [
      focusOn('host'),
      updated('updated'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('Enter', '{Enter}'),
    ],
    premise: (today) => {
      expect(at(today, 'updated')).toMatchObject({
        popup: OPEN,
        focus: 'host',
        host: { role: 'textbox', expanded: null, controls: 'list' },
      })
      expect(at(today, 'ArrowDown').host?.activedescendant).toBe('Alan')
      expect(at(today, 'Enter').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'picked: Alan',
        'root: false item-press',
      ])
    },
    flips: [{ field: 'guards', today: [0, 4, 4, 0], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'a contenteditable host: a press on it leaves it open (exempt)',
    scene: { host: 'editable' },
    steps: [focusOn('host'), updated('updated'), click('host', 'host clicked')],
    premise: (today) => {
      expect(at(today, 'host clicked')).toMatchObject({
        popup: OPEN,
        focus: 'host',
      })
      expect(today.changes).toEqual(['root: true imperative-action'])
    },
    flips: [{ field: 'guards', today: [0, 4, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'a contenteditable host: focus moving out of it closes it (focus-out)',
    scene: { host: 'editable' },
    steps: [focusOn('host'), updated('updated'), focusOn('outside')],
    premise: (today) => {
      expect(at(today, 'outside focused').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
    flips: [{ field: 'guards', today: [0, 4, 0], ours: [0, 0, 0] }],
  },

  // Pointer
  {
    name: 'resting the pointer on a row highlights it; the host’s activedescendant stays off',
    steps: [
      opened,
      ['Bob hovered', () => userEvent.hover(byTestId('Bob') as Element)],
      pause('rested', 150),
    ],
    premise: (today) => {
      expect(at(today, 'rested')).toMatchObject({
        highlighted: 'Bob',
        host: { activedescendant: null },
      })
    },
    flips: [{ field: 'guards', today: [4, 4, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'a click on a row picks it: the text replaced, closed (item-press), focus in the host',
    steps: [opened, click('Bob')],
    premise: (today) => {
      expect(at(today, 'Bob clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'host',
        host: { value: '@Bob ' },
      })
      expect(today.changes.slice(-2)).toEqual([
        'picked: Bob',
        'root: false item-press',
      ])
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'a press in the popup, not on a row, leaves it open, focus in the host',
    steps: [opened, pressAt('note', 'note pressed')],
    premise: (today) => {
      expect(at(today, 'note pressed')).toMatchObject({
        popup: OPEN,
        focus: 'host',
      })
      expect(today.changes).toContain('pressed on the note')
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },

  // A field in the popup
  {
    name: 'a field in the popup takes focus and leaves it open; a click back in a driven host leaves it open',
    scene: { host: 'input', popupField: true },
    steps: [
      focusOn('host'),
      updated('updated'),
      click('popup-field'),
      click('host', 'host clicked'),
    ],
    premise: (today) => {
      expect(at(today, 'popup-field clicked')).toMatchObject({
        popup: OPEN,
        focus: 'popup-field',
      })
      expect(at(today, 'host clicked')).toMatchObject({
        popup: OPEN,
        focus: 'host',
      })
      expect(today.changes).toEqual(['root: true imperative-action'])
    },
    flips: [{ field: 'guards', today: [0, 4, 4, 4], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'a field in the popup, then a click back in the text trigger’s host: the menu closes and opens again (UI-797)',
    scene: { popupField: true },
    steps: [opened, click('popup-field'), click('host', 'host clicked')],
    premise: (today) => {
      expect(at(today, 'host clicked')).toMatchObject({
        popup: OPEN,
        focus: 'host',
      })
      // Closed and opened again by the text trigger, as the click moves its
      // caret: a bug (UI-797)
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'root: false imperative-action',
        'root: true imperative-action',
      ])
    },
    flips: [{ field: 'guards', today: [4, 4, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'a field in the popup, Tab: today it stays open, focus on a focus guard',
    scene: { popupField: true },
    steps: [opened, click('popup-field'), keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({ popup: OPEN, focus: 'guard' })
    },
    // No focus guards: Tab goes on in the page's order (past the popup, at its
    // end: the body), and it stays open, as Base UI's combobox does
    flips: [
      { field: 'guards', today: [4, 4, 4], ours: [0, 0, 0] },
      { step: 'Tab', today: { focus: 'guard' }, ours: { focus: 'body' } },
    ],
  },
  {
    name: 'a field in the popup, Shift+Tab: today it stays open, focus back in the host',
    scene: { popupField: true },
    steps: [
      opened,
      click('popup-field'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      expect(at(today, 'Shift+Tab')).toMatchObject({
        popup: OPEN,
        focus: 'host',
      })
    },
    // No focus guards: Shift+Tab goes back in the page's order (the last
    // element before the popup), and it stays open, as Base UI's combobox does
    flips: [
      { field: 'guards', today: [4, 4, 4], ours: [0, 0, 0] },
      {
        step: 'Shift+Tab',
        today: { focus: 'host' },
        ours: { focus: 'outside' },
      },
    ],
  },
  {
    name: 'a field in the popup, Escape: it closes (escape-key), focus lost to the body',
    scene: { popupField: true },
    steps: [opened, click('popup-field'), keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes.at(-1)).toBe('root: false escape-key')
    },
    flips: [{ field: 'guards', today: [4, 4, 0], ours: [0, 0, 0] }],
  },

  // Outside
  {
    name: 'a press outside closes it (outside-press), focus there',
    steps: [opened, click('outside')],
    premise: (today) => {
      expect(at(today, 'outside clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'outside',
      })
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'a touch outside: today it closes as it touches down',
    steps: [
      opened,
      [
        'touched down outside',
        () =>
          (byTestId('outside') as Element).dispatchEvent(
            new PointerEvent('pointerdown', { ...MOUSE, pointerType: 'touch' }),
          ),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'touched down outside').popup).toBe('unmounted')
    },
    // Our layer's touch outside closes it as it taps (its own pin, below), not
    // as it touches down
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'touched down outside',
        today: CLOSED('host', hostAs(false, '@')),
        ours: OPEN_ROWS('host', hostAs(true, '@'), [43, 319, 160, 144]),
      },
      {
        step: 'changes',
        today: ['root: true imperative-action', 'root: false outside-press'],
        ours: ['root: true imperative-action'],
      },
    ],
  },
  {
    name: 'a click outside no press made (a script’s click()) closes it (outside-press), focus staying in the host',
    steps: [
      opened,
      [
        'clicked outside, no press',
        () => (byTestId('outside') as HTMLElement).click(),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'clicked outside, no press')).toMatchObject({
        popup: 'unmounted',
        focus: 'host',
      })
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'a press on the host leaves it open (the host is exempt)',
    steps: [opened, click('host', 'host clicked')],
    premise: (today) => {
      expect(at(today, 'host clicked')).toMatchObject({
        popup: OPEN,
        focus: 'host',
      })
      expect(today.changes).toEqual(['root: true imperative-action'])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'a label in the popup clicking an input outside closes it, focus on that input',
    scene: { popupLabel: true },
    steps: [opened, click('popup-label')],
    premise: (today) => {
      expect(at(today, 'popup-label clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'ext',
      })
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },

  // Focus moves
  {
    name: 'focus moved out of the host by a script closes it (focus-out)',
    steps: [opened, focusOn('outside')],
    premise: (today) => {
      expect(at(today, 'outside focused').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'the host blurred to the body closes it (focus-out)',
    steps: [
      opened,
      ['host blurred', () => (byTestId('host') as HTMLElement).blur()],
    ],
    premise: (today) => {
      expect(at(today, 'host blurred')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'the host blurred and focused again in the same task leaves it open',
    steps: [
      opened,
      [
        'host blurred and focused',
        () => {
          const host = byTestId('host') as HTMLElement
          host.blur()
          host.focus()
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'host blurred and focused')).toMatchObject({
        popup: OPEN,
        focus: 'host',
      })
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },

  // Placement
  {
    name: 'placed below the caret anchor, aligned at its start, never modal',
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        placement: { side: 'bottom', align: 'start', against: 'below' },
        scrollLocked: false,
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'the Positioner’s side top: placed above the caret',
    scene: { side: 'top' },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened').placement).toMatchObject({
        side: 'top',
        against: 'above',
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'near the viewport’s bottom edge: it flips above, and holds there as the rows shrink to fit below',
    scene: { nearBottom: true },
    steps: [opened, typed('b')],
    premise: (today) => {
      expect(at(today, 'opened').placement).toMatchObject({
        side: 'top',
        against: 'above',
      })
      expect(at(today, 'typed b')).toMatchObject({
        rows: ['Bob'],
        placement: { side: 'top' },
      })
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'the anchor measured again on each update(): the popup follows the caret',
    scene: { host: 'input' },
    steps: [
      focusOn('host'),
      updated('updated'),
      updated('caret moved', 'a', 90),
    ],
    premise: (today) => {
      const before = at(today, 'updated').placement?.box[0] ?? 0
      const after = at(today, 'caret moved').placement?.box[0] ?? 0
      expect(after - before).toBe(80)
    },
    flips: [{ field: 'guards', today: [0, 4, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'an anchor that measures nothing keeps the last position',
    scene: { host: 'input' },
    steps: [
      focusOn('host'),
      updated('updated'),
      [
        'updated, no rect',
        () =>
          act(() => handles['']?.update({ query: 'a', anchor: () => null })),
      ],
    ],
    premise: (today) => {
      // Fewer rows: its height changes, where it is doesn't
      expect(at(today, 'updated, no rect').placement?.box.slice(0, 2)).toEqual(
        at(today, 'updated').placement?.box.slice(0, 2),
      )
    },
    flips: [{ field: 'guards', today: [0, 4, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'the host in a container that scrolls: the popup follows it',
    scene: { scroller: true },
    steps: [
      opened,
      [
        'scrolled',
        () => {
          ;(byTestId('scroller') as HTMLElement).scrollTop = 30
        },
      ],
    ],
    premise: (today) => {
      const before = at(today, 'opened').placement?.box[1] ?? 0
      const after = at(today, 'scrolled').placement?.box[1] ?? 0
      expect(before - after).toBe(30)
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'right to left, its side the logical inline-end: placed on the caret’s left',
    scene: { rtl: true, side: 'inline-end' },
    steps: [opened],
    premise: (today) => {
      // The host's left edge at 214, its caret (the @) just inside it: the
      // popup ends where the caret begins
      const placement = at(today, 'opened').placement
      expect(placement?.side).toBe('inline-end')
      const [left = 0, , width = 0] = placement?.box ?? []
      expect(left + width).toBeLessThanOrEqual(220)
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },

  // Nesting
  {
    name: 'in a Base UI Dialog: Escape in the host closes the menu alone, the Dialog stays open',
    scene: { inDialog: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        dialog: 'open',
        focus: 'host',
      })
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'root: false escape-key',
      ])
    },
    // Our portal is at `body`, where Base UI's nested in the Dialog's portal
    // element: that element is marked where its popup was
    flips: [
      { field: 'guards', today: [8, 4], ours: [4, 4] },
      {
        step: 'opened',
        today: { marked: ['dialog', 'guard', 'guard', 'page'] },
        ours: { marked: ['div', 'guard', 'guard', 'page'] },
      },
    ],
  },
  {
    name: 'in a Base UI Dialog, a driven host (its keys forwarded to the handle): Escape closes the menu alone',
    scene: { host: 'input', inDialog: true },
    steps: [focusOn('host'), updated('updated'), keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        dialog: 'open',
        focus: 'host',
      })
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'root: false escape-key',
      ])
    },
    // Our portal is at `body`, where Base UI's nested in the Dialog's portal
    // element: that element is marked where its popup was
    flips: [
      { field: 'guards', today: [4, 8, 4], ours: [4, 4, 4] },
      {
        step: 'updated',
        today: { marked: ['dialog', 'guard', 'guard', 'page'] },
        ours: { marked: ['div', 'guard', 'guard', 'page'] },
      },
    ],
  },
  {
    name: 'in a Base UI Dialog: a press in the Dialog outside the menu closes the menu alone',
    scene: { inDialog: true },
    steps: [opened, pressAt('dialog-body', 'dialog pressed')],
    premise: (today) => {
      expect(at(today, 'dialog pressed')).toMatchObject({
        popup: 'unmounted',
        dialog: 'open',
      })
    },
    // Our portal is at `body`, where Base UI's nested in the Dialog's portal
    // element: that element is marked where its popup was
    flips: [
      { field: 'guards', today: [8, 4], ours: [4, 4] },
      {
        step: 'opened',
        today: { marked: ['dialog', 'guard', 'guard', 'page'] },
        ours: { marked: ['div', 'guard', 'guard', 'page'] },
      },
    ],
  },
  {
    name: 'the host in an open DropdownMenu’s popup: @ opens it, a row picked closes it, the menu stays open',
    scene: { inMenu: true },
    steps: [opened, click('Bob')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({ popup: OPEN, menu: 'open' })
      expect(at(today, 'Bob clicked')).toMatchObject({
        popup: 'unmounted',
        menu: 'open',
        host: { value: '@Bob ' },
      })
    },
    // Our portal nests in the menu's: its positioner is marked in place of its
    // portal, and once the menu below closes, the open menu keeps the page
    // marked (Base UI's popover took the menu's mark off it as it closed)
    flips: [
      { field: 'guards', today: [8, 4], ours: [4, 4] },
      {
        step: 'opened',
        today: { marked: ['div', 'page'] },
        ours: { marked: ['backdrop', 'page'] },
      },
      {
        step: 'Bob clicked',
        today: { marked: [] },
        ours: { marked: ['page'] },
      },
    ],
  },
  {
    name: 'the host in a shadow root: @ opens it; today a press on the host closes it (outside-press): it isn’t exempt there',
    scene: { shadow: true },
    steps: [opened, click('host', 'host clicked')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({ popup: OPEN, focus: 'host' })
      expect(at(today, 'host clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'host',
      })
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
    // A press on a host in a shadow root is the host's (the press's composed
    // target), so it stays open
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'host clicked',
        today: CLOSED('host', hostAs(false, '@')),
        ours: OPEN_ROWS('host', hostAs(true, '@'), [43, 319, 160, 144]),
      },
      {
        step: 'changes',
        today: ['root: true imperative-action', 'root: false outside-press'],
        ours: ['root: true imperative-action'],
      },
    ],
  },
  {
    name: 'two menus: one open, a press on the other’s host closes it (outside-press); @ typed there opens the other',
    scene: { second: true },
    steps: [opened, click('second-host', 'second host clicked'), typed('@')],
    premise: (today) => {
      expect(at(today, 'second host clicked').popup).toBe('unmounted')
      expect(at(today, 'typed @')).toMatchObject({
        popup: 'unmounted',
        second: OPEN,
      })
    },
    flips: [{ field: 'guards', today: [4, 0, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'two menus open (defaultOpen), focus on the page: Escape closes both',
    scene: { host: 'input', second: true, defaultOpen: true },
    steps: [focusOn('before'), keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'before focused')).toMatchObject({
        popup: OPEN,
        second: OPEN,
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        second: 'unmounted',
      })
    },
    // Escape closes the topmost popup alone, page-wide: the one opened last
    flips: [
      { field: 'guards', today: [8, 0], ours: [0, 0] },
      {
        step: 'Escape',
        today: CLOSED('before', hostAs(false, '')),
        ours: OPEN_ROWS(
          'before',
          hostAs(true, '', 'combobox'),
          [0, 0, 160, 144],
          'above',
        ),
      },
      {
        step: 'changes',
        today: ['root: false escape-key', 'second: false escape-key'],
        ours: ['second: false escape-key'],
      },
    ],
  },

  // Presence
  {
    name: 'an exit transition: mid-exit it fades, its marks gone; after it, it unmounts',
    scene: { exit: true },
    steps: [opened, keys('Escape', '{Escape}'), pause('exited', 500)],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'closed',
        leaving: { fading: true },
      })
      expect(at(today, 'exited').popup).toBe('unmounted')
    },
    flips: [{ field: 'guards', today: [4, 2, 0], ours: [0, 0, 0] }],
  },
  {
    name: 'kept mounted: closing completes (onOpenChangeComplete), the popup closed, not unmounted',
    scene: { keepMounted: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape').popup).toBe('closed')
      expect(today.changes).toContain('complete: false')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'async content: the loader’s rows once it answers',
    scene: { async: true },
    steps: [opened, typed('x')],
    premise: (today) => {
      expect(at(today, 'typed x').rows).toEqual(['Found-x'])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
]

describe('today’s SuggestionMenu, pinned before it moves onto our own layer', () => {
  // On our own layer: its portal, none of Base UI's popover's
  it('runs on our own layer: our portal, none of Base UI’s popover’s', async () => {
    changes = []
    freshHandles()
    await resetBrowserPointer()
    const view = render(<Version scene={{}} />)
    await settle()
    await opened[1]()
    await settle()
    expect([
      document.querySelectorAll('[data-base-ui-portal]').length,
      document.querySelectorAll('[data-layer-portal]').length,
      byTestId('positioner')?.closest('[data-layer-portal]') !== null,
    ]).toEqual([0, 1, true])
    view.unmount()
    view.container.remove()
    await settle()
  })

  // UI-795: our layer's touch outside closes it as it taps, not as it
  // touches down (a scroll's touch leaves it open), as Base UI's popover
  // takes a touch
  it('a touch outside: it stays open as it touches down, and closes as it taps', async () => {
    const touch = { ...MOUSE, pointerType: 'touch' }
    const result = await run({
      steps: [
        opened,
        [
          'touched down outside',
          () =>
            (byTestId('outside') as Element).dispatchEvent(
              new PointerEvent('pointerdown', touch),
            ),
        ],
        [
          'tapped',
          () => {
            // Its compatibility events, then its click
            const outside = byTestId('outside') as Element
            outside.dispatchEvent(new MouseEvent('mousedown', MOUSE))
            outside.dispatchEvent(new PointerEvent('pointerup', touch))
            outside.dispatchEvent(new MouseEvent('mouseup', MOUSE))
            outside.dispatchEvent(new PointerEvent('click', touch))
          },
        ],
      ],
    })
    expect(at(result, 'touched down outside').popup).toBe('open')
    expect(at(result, 'tapped').popup).toBe('unmounted')
    expect(result.changes).toEqual([
      'root: true imperative-action',
      'root: false outside-press',
    ])
  })

  // UI-795 (decision 4): the host is its layer's anchor, so its popup nests
  // in the popup the host is in, wherever its Root renders. A row picked
  // is inside that popup too: the DropdownMenu stays open (today's closed,
  // `outside-press`)
  it('a host in an open DropdownMenu’s popup, its Root outside it: a row picked leaves the menu open', async () => {
    const result = await run({
      scene: { inMenu: true, rootOutside: true },
      steps: [opened, click('Bob')],
    })
    expect(at(result, 'opened')).toMatchObject({ popup: 'open', menu: 'open' })
    expect(at(result, 'Bob clicked')).toMatchObject({
      popup: 'unmounted',
      menu: 'open',
      host: { value: '@Bob ' },
    })
    expect(result.changes).toEqual([
      'root: true imperative-action',
      'picked: Bob',
      'root: false item-press',
    ])
  })

  // UI-795: a press outside both closes both, the popup it's nested in
  // reported first (today's reported the suggestions first)
  it('a host in an open DropdownMenu’s popup, its Root outside it: a press outside closes both, the menu reported first', async () => {
    const result = await run({
      scene: { inMenu: true, rootOutside: true },
      steps: [opened, click('outside')],
    })
    expect(at(result, 'outside clicked')).toMatchObject({
      popup: 'unmounted',
      menu: 'closed',
    })
    expect(result.changes).toEqual([
      'root: true imperative-action',
      'menu: false outside-press',
      'root: false outside-press',
    ])
  })

  for (const script of scripts) {
    it(script.name, async () => {
      const result = await run(script)
      const today = asToday(result, script.flips ?? [])
      script.premise(today)
      expect(transcript(today)).toMatchSnapshot()
    })
  }
})
