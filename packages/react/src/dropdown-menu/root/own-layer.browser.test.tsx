import { Dialog } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover } from '@base-ui/react/popover'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import type { ItemDef } from '../../internal/popup-menu/data-first/types.js'
import {
  backdrop,
  hiddenElements,
  markedElements,
  scrollLocked,
} from '../../internal/popup-menu/layer/test-helpers.js'
import { createVanillaQueryLoader } from '../../loaders/vanilla.js'
import { DropdownMenu } from '../index.js'

// ============================================================================
// DropdownMenu on our own popup layer (UI-785), against the DropdownMenu it
// was on Base UI's popover, pinned whole before the switch (UI-775). Each
// script runs on the DropdownMenu: its changes from that one first
// (`flips`, each asserted, then put back as it was), then the facts of the
// old one it asserts (`premise`), then its result whole, one line per step
// (the snapshot).
//
// THE SNAPSHOT IS THE OLD DROPDOWNMENU'S: on Base UI's popover, recorded
// before the switch, and it can't be recorded again. Never update it with
// `-u`: a mismatch is a change of behaviour to fix, or a flip to assert
// apart (`flips`) and list in the changeset. `own-layer.snapshot.test.ts`
// fails if it's rewritten. Its two "hover-opened, then …" entries (UI-785
// round 1) were recorded the same way, later: their scripts run on the
// UI-775 tree (72eb9b36, today's DropdownMenu on Base UI's popover) in a
// scratch copy, which wrote them beside the 52 it matched.
//
// UI-787 round 1 recorded all 54 again the same way, once `settle()`
// committed the loader's answers apart from its frames (the List's row
// width had raced them): this harness on a `git archive` of 72eb9b36, its
// flips not applied, its detached trigger Base UI's (`Popover.createHandle`
// and `Popover.Trigger`, as first recorded), its tests after the scripts
// left out, into an empty snapshot, then matched twice more. Only the async
// script's row widths changed (`opened` and `searched`: `9px`, a frame
// before its rows were measured, now `44px` and `52px`).
// ============================================================================

interface Scene {
  modal?: boolean | 'trap-focus'
  closeOnOutsidePress?: 'click' | 'pointerdown'
  /** Its Trigger opens on hover, with these delays. */
  hover?: { delay?: number; closeDelay?: number }
  /** A second trigger in the root (`trigger-2`). */
  twoTriggers?: boolean
  /** The root's `triggerId` (its triggers have ids `t1` and `t2`), open. */
  triggerId?: string
  /** Escape in the submenu closes it alone. */
  submenuOwnEscape?: boolean
  /** The menu's `Backdrop` part covers the page, made interactive. */
  coveringBackdropPart?: boolean
  /** The popup's content has a button it portals out to the body. */
  portaledContent?: boolean
  /** The popup's content has a dropdown menu of its own. */
  nestedMenu?: boolean
  /** The popup's content has a Base UI popover of its own. */
  nestedPopover?: boolean
  /** Checkbox rows `cb-a` … `cb-c`, and a drag across them selects them. */
  checkboxes?: boolean
  /** Its Surface data-first, with an Input (as ContextMenu's harness). */
  data?: 'static' | 'async'
  /** A subpage (`page-trigger` opens it), its rows `p1` and `p2`. */
  subpage?: boolean
  /** The List measures its rows' width (`--row-width`). */
  rowWidth?: boolean
  /** A button in the popup that a press removes (`removable`). */
  removable?: boolean
  /** The popup's `finalFocus`: the page's `final` button. */
  finalFocus?: boolean
  /** The consumer's handlers on the Popup and Positioner. */
  handlers?: 'skip' | 'prevent'
  /** The consumer's handlers on the Trigger (press, click and keys). */
  triggerHandlers?: 'skip'
  /**
   * The Trigger's `render` element, whose `onPointerDown` skips the
   * trigger's handling while `renderSkips.on`.
   */
  renderSkip?: boolean
  /** Ids `t1` and `t2` on its two triggers. */
  triggerIds?: boolean
  /**
   * The second trigger alone opens on hover (`openOnHover`, delay 100): its
   * script opens the popup first, so it takes it at once, with no delay to
   * race (UI-818).
   */
  hoverSecond?: boolean
  /**
   * The root given a handle, opened by a detached trigger (`detached`,
   * payload `'P'`) outside it: recorded with Base UI's (`Popover.createHandle`
   * and a `Popover.Trigger`), run with ours since UI-786
   * (`DropdownMenu.createHandle` and a `DropdownMenu.Trigger`), the API it
   * changed.
   */
  baseUIHandle?: boolean
  /** Inside an open, non-modal Base UI Dialog. */
  inDialog?: boolean
  /** In Base UI's `DirectionProvider`, right to left. */
  rtl?: boolean
  /** Its trigger disabled. */
  disabledTrigger?: boolean
  /** Its trigger rendered as a `<div>`. */
  divTrigger?: boolean
  /** Its portal kept mounted. */
  keepMounted?: boolean
}

/** The root's actions (`actionsRef`), for a script to call. */
const actions = React.createRef<DropdownMenu.Root.Actions>()

const renderSkips = { on: false }
const RenderButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<'button'>
>(function RenderButton(props, ref) {
  return <button type="button" ref={ref} {...props} />
})

let changes: string[] = []

const record =
  (level: string) => (open: boolean, details: { reason: string }) => {
    changes.push(`${level}: ${open} ${details.reason}`)
  }

/** A consumer handler: skips the part's, or prevents the default. */
const consumer =
  (mode: Scene['handlers'], part: string) => (event: React.SyntheticEvent) => {
    if (mode === 'skip') {
      ;(
        event as unknown as { preventBaseUIHandler: () => void }
      ).preventBaseUIHandler()
    } else if (mode === 'prevent') {
      event.preventDefault()
    }
    if (
      event.type === 'keydown' ||
      event.type === 'pointerdown' ||
      event.type === 'click'
    ) {
      changes.push(`${part} ${event.type}`)
    }
  }

function item(value: string): ItemDef {
  return {
    kind: 'item',
    value,
    render: ({ props }) => (
      <DropdownMenu.Item {...props} data-testid={value}>
        {value}
      </DropdownMenu.Item>
    ),
  }
}

function DataRows() {
  const list = DropdownMenu.useDataList()
  return <>{list.nodes.map(list.renderNode)}</>
}

/** The async loader's answers, given by `settle()`. */
const pendingAnswers: Array<() => void> = []

function useData(data: Scene['data']) {
  const [loader] = React.useState(() =>
    createVanillaQueryLoader({
      // Its answer waits for the harness: `settle()` gives it as it
      // starts, so it commits as `settle()`'s `act` ends, however long the
      // step before took (a step outside `act` taking longer than the
      // network would commit it before, and measure its rows a frame early)
      fetcher: (query: string) =>
        new Promise<ItemDef[]>((resolve) => {
          pendingAnswers.push(() => resolve([item(`found-${query}`)]))
        }),
      debounce: 0,
    }),
  )
  if (!data) return {}
  return {
    content: [item('x'), item('y')],
    ...(data === 'async' ? { asyncContent: loader } : {}),
  }
}

const CHECKBOXES = ['a', 'b', 'c'] as const
const finalFocusRef = React.createRef<HTMLButtonElement>()

function Removable() {
  const [shown, setShown] = React.useState(true)
  if (!shown) return null
  return (
    <button
      type="button"
      data-testid="removable"
      onClick={() => setShown(false)}
    >
      Remove me
    </button>
  )
}

function Submenu(props: { scene: Scene }) {
  return (
    <DropdownMenu.Submenu
      onOpenChange={record('submenu')}
      closeRootOnEsc={!props.scene.submenuOwnEscape}
    >
      <DropdownMenu.SubmenuTrigger data-testid="more">
        More
      </DropdownMenu.SubmenuTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner
          data-testid="submenu-positioner"
          side={props.scene.rtl ? 'inline-end' : undefined}
        >
          <DropdownMenu.Popup data-testid="submenu" style={{ width: 120 }}>
            <DropdownMenu.Surface>
              <DropdownMenu.List data-testid="submenu-list">
                <DropdownMenu.Item data-testid="c">C</DropdownMenu.Item>
                <DropdownMenu.Item data-testid="d">D</DropdownMenu.Item>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Submenu>
  )
}

function Menu(props: { scene: Scene }) {
  const { scene } = props
  const data = useData(scene.data)
  const hover = scene.hover
  const handlers = scene.handlers
  const triggerHandlers = scene.triggerHandlers
  const named = scene.triggerId !== undefined || scene.triggerIds
  const trigger = (id: string, top: number) => (
    <DropdownMenu.Trigger
      data-testid={id}
      // Only when a script names it: an `id` left `undefined` would clobber
      // Base UI's generated one
      {...(named ? { id: id === 'trigger' ? 't1' : 't2' } : {})}
      openOnHover={
        hover !== undefined || (scene.hoverSecond === true && id !== 'trigger')
      }
      delay={scene.hoverSecond && id !== 'trigger' ? 100 : hover?.delay}
      closeDelay={hover?.closeDelay}
      disabled={scene.disabledTrigger}
      onPointerDown={
        triggerHandlers ? consumer(triggerHandlers, 'trigger') : undefined
      }
      onClick={
        triggerHandlers ? consumer(triggerHandlers, 'trigger') : undefined
      }
      onKeyDown={
        triggerHandlers ? consumer(triggerHandlers, 'trigger') : undefined
      }
      render={
        scene.divTrigger ? (
          <div />
        ) : scene.renderSkip ? (
          <RenderButton
            onPointerDown={(event) => {
              if (!renderSkips.on) return
              ;(
                event as unknown as { preventBaseUIHandler: () => void }
              ).preventBaseUIHandler()
            }}
          />
        ) : undefined
      }
      // Right to left, where its submenu has room on the left
      style={{
        position: 'fixed',
        top,
        left: scene.rtl ? 250 : 20,
        width: 100,
        height: 30,
      }}
    >
      {id}
    </DropdownMenu.Trigger>
  )
  return (
    <>
      <button
        type="button"
        data-testid="before"
        style={{ position: 'fixed', top: 20, left: 300 }}
      >
        before
      </button>
      {trigger('trigger', 20)}
      {(scene.twoTriggers ||
        scene.triggerIds ||
        scene.hoverSecond ||
        scene.triggerId !== undefined) &&
        trigger('trigger-2', 300)}
      <button
        type="button"
        data-testid="outside"
        style={{ position: 'fixed', top: 450, left: 20 }}
      >
        outside
      </button>
      <button
        type="button"
        data-testid="final"
        ref={finalFocusRef}
        style={{ position: 'fixed', top: 450, left: 200 }}
      >
        final
      </button>
      {scene.finalFocus && (
        <button
          type="button"
          data-testid="after-final"
          style={{ position: 'fixed', top: 500, left: 200 }}
        >
          after final
        </button>
      )}
      <DropdownMenu.Portal keepMounted={scene.keepMounted}>
        <DropdownMenu.Backdrop
          data-testid="backdrop-part"
          style={
            scene.coveringBackdropPart
              ? {
                  position: 'fixed',
                  inset: 0,
                  zIndex: 1,
                  pointerEvents: 'auto',
                }
              : undefined
          }
        />
        <DropdownMenu.Positioner
          data-testid="positioner"
          sideOffset={10}
          onKeyDown={handlers ? consumer(handlers, 'positioner') : undefined}
        >
          <DropdownMenu.Popup
            data-testid="popup"
            style={{ width: 140 }}
            finalFocus={scene.finalFocus ? finalFocusRef : undefined}
            onKeyDown={handlers ? consumer(handlers, 'popup') : undefined}
          >
            <DropdownMenu.Arrow data-testid="arrow" />
            {scene.removable && <Removable />}
            <DropdownMenu.Surface {...data}>
              {scene.data && (
                <DropdownMenu.Input aria-label="Search" data-testid="input" />
              )}
              <DropdownMenu.List
                data-testid="list"
                measureRowWidth={scene.rowWidth}
              >
                {scene.data && <DataRows />}
                {!scene.data && (
                  <>
                    <DropdownMenu.Item data-testid="a">A</DropdownMenu.Item>
                    <DropdownMenu.Item data-testid="b">
                      {scene.rowWidth ? 'A much longer row' : 'B'}
                    </DropdownMenu.Item>
                    <Submenu scene={scene} />
                  </>
                )}
                {scene.subpage && (
                  <DropdownMenu.SubpageTrigger
                    targetPageId="page"
                    data-testid="page-trigger"
                  >
                    Page
                  </DropdownMenu.SubpageTrigger>
                )}
                {scene.checkboxes &&
                  CHECKBOXES.map((name) => (
                    <DropdownMenu.CheckboxItem
                      key={name}
                      data-testid={`cb-${name}`}
                      onCheckedChange={(checked) =>
                        changes.push(`cb-${name}: ${checked}`)
                      }
                    >
                      {name}
                    </DropdownMenu.CheckboxItem>
                  ))}
              </DropdownMenu.List>
              {scene.nestedMenu && (
                <DropdownMenu.Root modal={false}>
                  <DropdownMenu.Trigger data-testid="nested-trigger">
                    Nested
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Positioner>
                      <DropdownMenu.Popup data-testid="nested-popup">
                        <DropdownMenu.Surface>
                          <DropdownMenu.List>
                            <DropdownMenu.Item data-testid="nested-item">
                              Nested item
                            </DropdownMenu.Item>
                          </DropdownMenu.List>
                        </DropdownMenu.Surface>
                      </DropdownMenu.Popup>
                    </DropdownMenu.Positioner>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              )}
              {scene.nestedPopover && (
                <Popover.Root>
                  <Popover.Trigger data-testid="nested-trigger">
                    Popover
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner>
                      <Popover.Popup data-testid="nested-popup">
                        <button type="button" data-testid="nested-item">
                          In the popover
                        </button>
                      </Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              )}
              {scene.portaledContent &&
                createPortal(
                  <button
                    type="button"
                    data-testid="portaled"
                    style={{ position: 'fixed', top: 600, left: 20 }}
                  >
                    portaled
                  </button>,
                  document.body,
                )}
            </DropdownMenu.Surface>
            {scene.subpage && (
              <DropdownMenu.Subpage pageId="page">
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.Item data-testid="p1">P1</DropdownMenu.Item>
                    <DropdownMenu.Item data-testid="p2">P2</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Subpage>
            )}
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </>
  )
}

function Version(props: { scene: Scene }) {
  const { scene } = props
  const [handle] = React.useState(() => DropdownMenu.createHandle<string>())
  const root = (
    <DropdownMenu.Root
      modal={scene.modal}
      closeOnOutsidePress={scene.closeOnOutsidePress}
      dragSelection={scene.checkboxes ? 'keep' : undefined}
      onOpenChange={record('root')}
      onOpenChangeComplete={
        scene.keepMounted
          ? (open) => changes.push(`complete: ${open}`)
          : undefined
      }
      actionsRef={actions}
      {...(scene.triggerId !== undefined
        ? { triggerId: scene.triggerId, defaultOpen: true }
        : {})}
      {...(scene.baseUIHandle ? { handle } : {})}
    >
      <Menu scene={scene} />
    </DropdownMenu.Root>
  )
  const content = (
    <>
      {scene.baseUIHandle && (
        <DropdownMenu.Trigger
          handle={handle}
          payload="P"
          data-testid="detached"
          style={{ position: 'fixed', top: 200, left: 250 }}
        >
          detached
        </DropdownMenu.Trigger>
      )}
      {scene.inDialog ? (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            {/* A box of its own in the viewport, clear of the page's
                elements, for a press on it */}
            <Dialog.Popup
              data-testid="dialog"
              style={{
                position: 'fixed',
                top: 620,
                left: 220,
                width: 180,
                height: 150,
              }}
            >
              {root}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        root
      )}
      <button
        type="button"
        data-testid="after"
        style={{ position: 'fixed', top: 550, left: 20 }}
      >
        after
      </button>
    </>
  )
  return (
    // Taller than the viewport, so a scroll lock shows
    <div data-testid="app" style={{ height: 3000 }}>
      {scene.rtl ? (
        <DirectionProvider direction="rtl">{content}</DirectionProvider>
      ) : (
        content
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

function popupSample(id: string) {
  const popup = byTestId(id)
  if (!popup) return 'unmounted'
  if (!popup.hasAttribute('data-open')) return 'closed'
  const rect = popup.getBoundingClientRect()
  return { at: [Math.round(rect.left), Math.round(rect.top)] }
}

function attributesOf(id: string, names: string[]) {
  const element = byTestId(id)
  if (!element) return null
  return Object.fromEntries(
    names.map((name) => [name, element.getAttribute(name)]),
  )
}

function describeFocus(): string {
  const active = document.activeElement
  if (!active || active === document.body) return 'body'
  const id = active.getAttribute('data-testid')
  if (id) return id
  if (
    active.hasAttribute('data-base-ui-focus-guard') ||
    active.hasAttribute('data-layer-focus-guard')
  ) {
    return 'guard'
  }
  return active.tagName.toLowerCase()
}

/** A trigger's attributes, its popup's id as whether it names the popup. */
function triggerSample(id: string) {
  const trigger = byTestId(id)
  if (!trigger) return null
  const controls = trigger.getAttribute('aria-controls')
  return {
    expanded: trigger.getAttribute('aria-expanded'),
    haspopup: trigger.getAttribute('aria-haspopup'),
    controlsPopup:
      controls === null ? null : controls === byTestId('popup')?.id,
    popupOpen: trigger.hasAttribute('data-popup-open'),
    pressed: trigger.hasAttribute('data-pressed'),
  }
}

function sample() {
  return {
    popup: popupSample('popup'),
    submenu: popupSample('submenu'),
    focus: describeFocus(),
    highlighted:
      document
        .querySelector('[data-highlighted]')
        ?.getAttribute('data-testid') ?? null,
    trigger: triggerSample('trigger'),
    trigger2: triggerSample('trigger-2'),
    detached: triggerSample('detached'),
    dialog: byTestId('dialog') ? 'open' : 'closed',
    scrollLocked: scrollLocked(),
    backdrop: backdrop(byTestId('trigger')),
    marked: markedElements(),
    hidden: hiddenElements(document, { guards: false }),
    // Focus guards (hidden themselves): the popup's, its portal's, its trigger's
    guards: hiddenElements().filter((name) => name === 'guard').length,
    nestedPopup: popupSample('nested-popup'),
    backdropPart: attributesOf('backdrop-part', ['data-open', 'data-closed']),
    arrow: attributesOf('arrow', ['data-side', 'data-align', 'aria-hidden']),
    positioner: attributesOf('positioner', ['data-side', 'data-align']),
    submenuPositioner: attributesOf('submenu-positioner', [
      'data-side',
      'data-align',
    ]),
    pending: CHECKBOXES.filter((name) =>
      byTestId(`cb-${name}`)?.hasAttribute('data-pending'),
    ),
    rows: [
      ...(byTestId('popup')?.querySelectorAll(
        '[role="option"], [role^="menuitem"]',
      ) ?? []),
    ]
      .filter((row) => row.getClientRects().length > 0)
      .map((row) => row.getAttribute('data-testid')),
    rowWidth:
      byTestId('popup')?.style.getPropertyValue('--row-width').trim() || null,
  }
}

type Sample = ReturnType<typeof sample>
type Step = readonly [string, () => Promise<unknown> | unknown]

/**
 * A change from the old DropdownMenu, listed in the changeset: a step's
 * fields as the old one had them (`today`) and as they are now (`ours`), or
 * its open changes (`step: 'changes'`).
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

interface Script {
  readonly name: string
  readonly scene?: Scene
  readonly steps: readonly Step[]
  readonly premise: (today: Result) => void
  readonly flips?: readonly Flip[]
  /** Not run any more, and why. */
  readonly skipped?: string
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
  // their own: the frames after them always see what they render (the
  // List's row width, measured in a frame), never a frame before it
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

async function run(script: Pick<Script, 'scene' | 'steps'>): Promise<Result> {
  changes = []
  // A script before's, never given
  pendingAnswers.length = 0
  await resetBrowserPointer()
  const view = render(<Version scene={script.scene ?? {}} />)
  await settle()
  const samples: [string, Sample][] = []
  for (const [name, step] of script.steps) {
    await step()
    await settle()
    samples.push([name, sample()])
  }
  view.unmount()
  view.container.remove()
  await settle()
  return { samples, changes: [...changes] }
}

const at = (result: Result, name: string): Sample => {
  const found = result.samples.find(([step]) => step === name)
  if (!found) throw new Error(`no step ${name}`)
  return found[1]
}

/** Its flips asserted, then put back as the old DropdownMenu had them. */
function asToday(result: Result, flips: readonly Flip[]): Result {
  let changes = result.changes
  const samples = result.samples.map(
    ([name, sample]) => [name, { ...sample }] as [string, Sample],
  )
  for (const flip of flips) {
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
const click = (id: string, name = `${id} clicked`): Step => [
  name,
  () => userEvent.click(byTestId(id) as Element, { force: true }),
]
const hover = (id: string, name = `${id} hovered`): Step => [
  name,
  () => userEvent.hover(byTestId(id) as Element),
]
const focusOn = (id: string): Step => [
  `${id} focused`,
  () => (byTestId(id) as HTMLElement).focus(),
]
const pause = (name: string, ms: number): Step => [name, () => wait(ms)]
/** The pointer at a point on the page (the page's `app` element). */
const pointAt = (name: string, x: number, y: number): Step => [
  name,
  () =>
    userEvent.hover(byTestId('app') as Element, {
      position: { x, y },
      force: true,
    }),
]
const opened = click('trigger', 'opened')
const OPEN = { at: expect.any(Array) }

// The hover scripts' delays (UI-818). A sample lands after its step and
// `settle()`, however long they take on a slow runner, so each delay outlasts
// what comes before a sample that expects it still running, and runs out
// before a pause that expects it over. The open delay outlasts "trigger
// hovered", about 70 ms after the mouse enters on a fast machine, and runs
// out before "rested", whose 300 ms start once that sample is taken. The
// close delay outlasts the way back to the trigger, about 270 ms after
// leaving on a fast machine, and runs out before "back 400 ms", 100 + 400 after
// leaving. Neither can be longer without new step names. A later open also
// leaves a click or Enter after "rested" more of the 500 ms in which it keeps
// a hover's open (Base UI's patient click), about 300 ms on a fast machine.
// At 100 and 300, a slow runner's samples came too late; a far slower one can
// still outrun these.
const HOVER_DELAY = 300
const CLOSE_DELAY = 500

const dragged: Step = [
  'dragged',
  () => {
    const center = (name: string) => {
      const rect = (byTestId(`cb-${name}`) as Element).getBoundingClientRect()
      return { clientX: rect.left + 4, clientY: rect.top + rect.height / 2 }
    }
    const press = { ...MOUSE, pointerId: 1 }
    ;(byTestId('cb-a') as Element).dispatchEvent(
      new PointerEvent('pointerdown', { ...press, ...center('a') }),
    )
    document.dispatchEvent(
      new PointerEvent('pointermove', { ...press, ...center('c') }),
    )
  },
]
const released: Step = [
  'released',
  () => {
    const rect = byTestId('cb-c')?.getBoundingClientRect()
    document.dispatchEvent(
      new PointerEvent('pointerup', {
        ...MOUSE,
        pointerId: 1,
        clientX: rect ? rect.left + 4 : 0,
        clientY: rect ? rect.top + rect.height / 2 : 0,
      }),
    )
  },
]

// ---------------------------------------------------------------------------
// Scripts
// ---------------------------------------------------------------------------

const scripts: Script[] = [
  // Opening and closing
  {
    name: 'a click opens it, modal: the page locked, a backdrop with the trigger cut out, the rest marked',
    steps: [opened, click('trigger', 'clicked again')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        scrollLocked: true,
        trigger: { expanded: 'true', popupOpen: true, pressed: true },
      })
      expect(at(today, 'clicked again').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false trigger-press',
      ])
    },
  },
  {
    name: 'not modal: nothing locked, no backdrop',
    scene: { modal: false },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        scrollLocked: false,
        backdrop: 'none',
      })
    },
  },
  {
    name: 'trap-focus: nothing locked, no backdrop; Tab closes it (its own Tab handling), focus on to the page',
    scene: { modal: 'trap-focus' },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        scrollLocked: false,
        backdrop: 'none',
      })
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'outside',
      })
    },
  },
  {
    name: 'the keyboard: Enter on the trigger opens it, arrows move the highlight, Enter presses a row',
    steps: [
      focusOn('trigger'),
      keys('Enter', '{Enter}'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('Enter on a row', '{Enter}'),
    ],
    premise: (today) => {
      expect(at(today, 'Enter').popup).toMatchObject(OPEN)
      expect(at(today, 'Enter on a row').popup).toBe('unmounted')
    },
  },
  {
    name: 'ArrowDown on the trigger doesn’t open it',
    steps: [focusOn('trigger'), keys('ArrowDown', '{ArrowDown}')],
    premise: (today) => {
      expect(at(today, 'ArrowDown')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
    },
  },
  {
    name: 'Escape closes it, focus back on the trigger',
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
    },
  },
  {
    name: 'a press outside (on the backdrop) closes it as it goes down',
    steps: [
      opened,
      [
        'pressed outside',
        () =>
          userEvent.click(byTestId('app') as Element, {
            position: { x: 300, y: 700 },
            force: true,
          }),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed outside').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'not modal, a press on an element outside closes it',
    scene: { modal: false },
    steps: [opened, click('outside')],
    premise: (today) => {
      expect(at(today, 'outside clicked').popup).toBe('unmounted')
    },
  },
  {
    name: 'closing on a click outside: a press held there leaves it open, its release closes it',
    scene: { modal: false, closeOnOutsidePress: 'click' },
    steps: [
      opened,
      [
        'held outside',
        () => {
          const outside = byTestId('outside') as Element
          outside.dispatchEvent(new PointerEvent('pointerdown', MOUSE))
          outside.dispatchEvent(new MouseEvent('mousedown', MOUSE))
        },
      ],
      [
        'released',
        () => {
          const outside = byTestId('outside') as Element
          outside.dispatchEvent(new PointerEvent('pointerup', MOUSE))
          outside.dispatchEvent(new MouseEvent('mouseup', MOUSE))
          outside.dispatchEvent(new PointerEvent('click', MOUSE))
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'held outside').popup).toMatchObject(OPEN)
      expect(at(today, 'released').popup).toBe('unmounted')
    },
  },
  {
    name: 'a touch outside, not modal: today it closes as it touches down',
    scene: { modal: false },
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
    // Our layer's touch outside closes it as it taps, as Base UI's popover
    // takes one (its own test, below), not as it touches down
    flips: [
      {
        step: 'touched down outside',
        today: {
          popup: 'unmounted',
          focus: 'trigger',
          highlighted: null,
          trigger: {
            expanded: 'false',
            haspopup: 'dialog',
            controlsPopup: null,
            popupOpen: false,
            pressed: false,
          },
          marked: [],
          hidden: [],
          guards: 0,
          backdropPart: null,
          arrow: null,
          positioner: null,
          rows: [],
          rowWidth: null,
        },
        ours: {
          popup: { at: [5, 60] },
          focus: 'list',
          highlighted: 'a',
          trigger: {
            expanded: 'true',
            haspopup: 'dialog',
            controlsPopup: true,
            popupOpen: true,
            pressed: true,
          },
          marked: ['backdrop-part', 'page'],
          hidden: ['arrow'],
          guards: 6,
          backdropPart: { 'data-open': '', 'data-closed': null },
          arrow: {
            'data-side': 'bottom',
            'data-align': 'center',
            'aria-hidden': 'true',
          },
          positioner: { 'data-side': 'bottom', 'data-align': 'center' },
          rows: ['a', 'b', 'more'],
          rowWidth: '36px',
        },
      },
      {
        step: 'changes',
        today: ['root: true trigger-press', 'root: false outside-press'],
        ours: ['root: true trigger-press'],
      },
    ],
  },
  {
    name: 'Tab in the popup closes it (its own Tab handling)',
    scene: { modal: false },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab').popup).toBe('unmounted')
    },
  },
  {
    name: 'Shift+Tab in the popup closes it, focus before the trigger',
    scene: { modal: false },
    steps: [opened, keys('Shift+Tab', '{Shift>}{Tab}{/Shift}')],
    premise: (today) => {
      expect(at(today, 'Shift+Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'before',
      })
    },
  },

  // Hover
  {
    name: 'hover: a mouse resting on the trigger opens it after its delay, and leaving both closes it',
    scene: { modal: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested 300 ms', 300),
      pointAt('left for the page', 380, 800),
      pause('left 200 ms', 200),
    ],
    premise: (today) => {
      expect(at(today, 'trigger hovered').popup).not.toMatchObject(OPEN)
      expect(at(today, 'rested 300 ms').popup).toMatchObject(OPEN)
      expect(at(today, 'left 200 ms').popup).not.toMatchObject(OPEN)
      expect(today.changes[0]).toBe('root: true trigger-hover')
    },
  },
  {
    name: 'hover: the pointer crossing to the popup through the safe polygon keeps it open',
    scene: { modal: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      pointAt('in the gap toward the popup', 75, 55),
      pause('in the gap 100 ms', 100),
      hover('popup', 'on the popup'),
      pause('on the popup 200 ms', 200),
    ],
    premise: (today) => {
      expect(at(today, 'on the popup 200 ms').popup).toMatchObject(OPEN)
    },
  },
  {
    name: 'hover with a close delay: leaving starts it, coming back within it keeps it open',
    scene: {
      modal: false,
      hover: { delay: HOVER_DELAY, closeDelay: CLOSE_DELAY },
    },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      pointAt('left', 380, 800),
      pause('left 100 ms', 100),
      hover('trigger', 'back on the trigger'),
      pause('back 400 ms', 400),
    ],
    premise: (today) => {
      expect(at(today, 'left 100 ms').popup).toMatchObject(OPEN)
      expect(at(today, 'back 400 ms').popup).toMatchObject(OPEN)
    },
  },
  {
    name: 'hover, then a click soon after: the trigger’s press closes it (its own press-close), and a click opens it again',
    scene: { modal: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      click('trigger', 'clicked'),
      pause('a while', 700),
      click('trigger', 'clicked again'),
    ],
    premise: (today) => {
      expect(at(today, 'rested').popup).toMatchObject(OPEN)
      expect(at(today, 'clicked').popup).toBe('unmounted')
    },
  },
  {
    name: 'hover-opened: the List takes focus; focus lost from inside isn’t restored',
    scene: { modal: false, hover: { delay: HOVER_DELAY }, removable: true },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      [
        'removable focused',
        () => (byTestId('removable') as HTMLElement).focus(),
      ],
      ['removed', () => (byTestId('removable') as HTMLElement).click()],
    ],
    premise: (today) => {
      expect(at(today, 'rested')).toMatchObject({ popup: OPEN, focus: 'list' })
      expect(at(today, 'removed')).toMatchObject({ popup: OPEN, focus: 'body' })
    },
  },
  {
    name: 'hover-opened: Tab three times from the trigger',
    scene: { modal: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      focusOn('trigger'),
      keys('Tab', '{Tab}'),
      keys('Tab again', '{Tab}'),
      keys('Tab a third time', '{Tab}'),
    ],
    premise: (today) => {
      // Out of Tab's order: from the trigger to a guard, then on to the
      // page, never into the popup
      expect(at(today, 'rested')).toMatchObject({ popup: OPEN, focus: 'list' })
      expect(
        ['Tab', 'Tab again', 'Tab a third time'].map(
          (step) => at(today, step).focus,
        ),
      ).toEqual(['guard', 'outside', 'final'])
      expect(at(today, 'Tab a third time').popup).toMatchObject(OPEN)
    },
  },
  {
    name: 'hover-opened, then Enter on the focused trigger: it stays open, focus on its List; ArrowDown moves the highlight, then Tab twice',
    scene: { modal: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      focusOn('trigger'),
      keys('Enter', '{Enter}'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('Tab', '{Tab}'),
      keys('Tab again', '{Tab}'),
    ],
    premise: (today) => {
      // Enter upgrades the hover's open: it stays open (no change reported),
      // its guards come on, and focus goes back to its List, whose keys move
      // the highlight; Tab closes it (focus-out) and goes on to the page
      expect(at(today, 'rested')).toMatchObject({ popup: OPEN, guards: 2 })
      expect(at(today, 'trigger focused').focus).toBe('trigger')
      expect(at(today, 'Enter')).toMatchObject({
        popup: OPEN,
        focus: 'list',
        guards: 6,
      })
      expect(at(today, 'ArrowDown')).toMatchObject({
        focus: 'list',
        highlighted: 'b',
      })
      expect(['Tab', 'Tab again'].map((step) => at(today, step).focus)).toEqual(
        ['outside', 'final'],
      )
      expect(at(today, 'Tab').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-hover',
        'root: false focus-out',
      ])
    },
  },
  {
    name: 'hover-opened, then a click on the trigger, closing on a click outside: it stays open, focus on its List; ArrowDown moves the highlight, then Tab twice',
    scene: {
      modal: false,
      hover: { delay: HOVER_DELAY },
      closeOnOutsidePress: 'click',
    },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      click('trigger'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('Tab', '{Tab}'),
      keys('Tab again', '{Tab}'),
    ],
    premise: (today) => {
      // The click upgrades the hover's open (with closing on a click
      // outside, the trigger's press doesn't close it): it stays open,
      // focus on its List, whose keys move the highlight; Tab closes it
      expect(at(today, 'trigger clicked')).toMatchObject({
        popup: OPEN,
        focus: 'list',
        guards: 6,
      })
      expect(at(today, 'ArrowDown')).toMatchObject({
        focus: 'list',
        highlighted: 'b',
      })
      expect(['Tab', 'Tab again'].map((step) => at(today, step).focus)).toEqual(
        ['outside', 'final'],
      )
      expect(at(today, 'Tab').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-hover',
        'root: false focus-out',
      ])
    },
  },
  {
    name: 'hover-opened: Shift+Tab from an element after the menu',
    scene: { modal: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      focusOn('after'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
      keys('Shift+Tab again', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      // Back through the page, never into the popup
      expect(
        ['Shift+Tab', 'Shift+Tab again'].map((step) => at(today, step).focus),
      ).toEqual(['final', 'outside'])
      expect(at(today, 'Shift+Tab again').popup).toMatchObject(OPEN)
    },
  },
  {
    name: 'a click opens it from the first trigger, then the mouse rests on a second that opens on hover (UI-773’s deliberate difference)',
    scene: { modal: false, hoverSecond: true },
    steps: [
      opened,
      keys('ArrowDown', '{ArrowDown}'),
      hover('trigger-2', 'rested on the second'),
      pause('rested 300 ms', 300),
    ],
    premise: (today) => {
      // Open from the second now, focus back on the first trigger
      expect(at(today, 'ArrowDown').focus).toBe('list')
      expect(at(today, 'rested 300 ms')).toMatchObject({
        popup: OPEN,
        focus: 'trigger',
        trigger: { expanded: 'false' },
        trigger2: { expanded: 'true' },
      })
    },
    // UI-773's deliberate difference: focus stays in the popup, which moves
    // to the second trigger, where the old DropdownMenu sent it back to the
    // first (Base UI's focus manager returning it as the popup's trigger
    // changed)
    // UI-786: the move to the second trigger is an open change the
    // consumer hears (`trigger-hover`, from the second), as Base UI's
    // popover tells it; the old DropdownMenu kept it to itself
    flips: [
      {
        step: 'rested on the second',
        today: { focus: 'trigger' },
        ours: { focus: 'list' },
      },
      {
        step: 'rested 300 ms',
        today: { focus: 'trigger' },
        ours: { focus: 'list' },
      },
      {
        step: 'changes',
        today: ['root: true trigger-press'],
        ours: ['root: true trigger-press', 'root: true trigger-hover'],
      },
    ],
  },
  {
    name: 'hover with a close delay into a submenu: the pointer moving to its trigger opens it, the root stays open',
    // Its close delay never starts (the pointer leaves the trigger into the
    // popup), so nothing races it (UI-818)
    scene: { modal: false, hover: { delay: HOVER_DELAY, closeDelay: 200 } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      hover('a', 'on a row'),
      hover('more', 'on the submenu’s trigger'),
      pause('a while', 300),
      hover('c', 'on the submenu’s row'),
      pause('a while longer', 300),
    ],
    premise: (today) => {
      expect(at(today, 'on the submenu’s trigger')).toMatchObject({
        popup: OPEN,
        submenu: OPEN,
      })
      expect(at(today, 'a while longer')).toMatchObject({
        popup: OPEN,
        submenu: OPEN,
        focus: 'submenu-list',
      })
    },
  },

  // Triggers
  {
    name: 'two triggers: a click on the second opens it there; a press on the first closes it',
    scene: { modal: false, twoTriggers: true },
    steps: [click('trigger-2'), click('trigger')],
    premise: (today) => {
      // Placed against the second (it's at the page's top 300), which
      // names it
      expect(at(today, 'trigger-2 clicked')).toMatchObject({
        popup: { at: [5, 340] },
        trigger: { expanded: 'false' },
        trigger2: { expanded: 'true', popupOpen: true },
      })
      expect(at(today, 'trigger clicked').popup).toBe('unmounted')
    },
    // UI-786: a press on another trigger than the one it's open from moves
    // it there (`trigger-press`, from the first), as Base UI's popover does;
    // the old DropdownMenu's press closed it. A press on the one it's open
    // from still closes it, on `pointerdown`
    flips: [
      {
        step: 'trigger clicked',
        today: {
          popup: 'unmounted',
          highlighted: null,
          trigger: {
            expanded: 'false',
            haspopup: 'dialog',
            controlsPopup: null,
            popupOpen: false,
            pressed: false,
          },
          marked: [],
          hidden: [],
          guards: 0,
          backdropPart: null,
          arrow: null,
          positioner: null,
          rows: [],
          rowWidth: null,
        },
        ours: {
          popup: { at: [5, 60] },
          highlighted: 'a',
          trigger: {
            expanded: 'true',
            haspopup: 'dialog',
            controlsPopup: true,
            popupOpen: true,
            pressed: true,
          },
          marked: ['backdrop-part', 'page'],
          hidden: ['arrow'],
          guards: 6,
          backdropPart: { 'data-open': '', 'data-closed': null },
          arrow: {
            'data-side': 'bottom',
            'data-align': 'center',
            'aria-hidden': 'true',
          },
          positioner: { 'data-side': 'bottom', 'data-align': 'center' },
          rows: ['a', 'b', 'more'],
          rowWidth: '36px',
        },
      },
      {
        step: 'changes',
        today: ['root: true trigger-press', 'root: false trigger-press'],
        ours: ['root: true trigger-press', 'root: true trigger-press'],
      },
    ],
  },
  {
    name: 'the root’s triggerId naming the second trigger (ids t1, t2), open',
    scene: { modal: false, triggerId: 't2' },
    steps: [
      pause('opened', 50),
      [
        'its ids on its triggers’ elements',
        () => {
          expect(byTestId('trigger')?.id).toBe('t1')
          expect(byTestId('trigger-2')?.id).toBe('t2')
        },
      ],
    ],
    premise: (today) => {
      // `triggerId` can't name a DropdownMenu trigger today: its `id` lands
      // on its element, not on Base UI's trigger, which has its own. The
      // popup opens from no trigger, at the page's corner, neither expanded
      expect(at(today, 'opened')).toMatchObject({
        popup: { at: [0, 0] },
        trigger: { expanded: 'false' },
        trigger2: { expanded: 'false' },
      })
    },
    // UI-786 (decision 3's flip): the Trigger's `id` is its trigger's, so
    // `triggerId` names it: open from the second, placed against it, it's
    // expanded and names the popup; not modal, with a trigger, no backdrop
    // covers the page, and the guards beside the trigger come (as Base UI's
    // popover has it)
    flips: ['opened', 'its ids on its triggers’ elements'].map((step) => ({
      step,
      today: {
        popup: { at: [0, 0] },
        trigger2: {
          expanded: 'false',
          haspopup: 'dialog',
          controlsPopup: null,
          popupOpen: false,
          pressed: false,
        },
        backdrop: 'full' as const,
        guards: 4,
      },
      ours: {
        popup: { at: [5, 340] },
        trigger2: {
          expanded: 'true',
          haspopup: 'dialog',
          controlsPopup: true,
          popupOpen: true,
          pressed: false,
        },
        backdrop: 'none' as const,
        guards: 6,
      },
    })),
  },

  // Submenus
  {
    name: 'a submenu: a hover opens it, ArrowLeft closes it, a press on its row closes the whole menu',
    steps: [
      opened,
      hover('more'),
      keys('ArrowRight', '{ArrowRight}'),
      keys('ArrowLeft', '{ArrowLeft}'),
      keys('ArrowRight again', '{ArrowRight}'),
      click('c'),
    ],
    premise: (today) => {
      expect(at(today, 'more hovered').submenu).toMatchObject(OPEN)
      expect(at(today, 'ArrowLeft').submenu).toBe('unmounted')
      expect(at(today, 'c clicked')).toMatchObject({
        popup: 'unmounted',
        submenu: 'unmounted',
      })
    },
  },
  {
    name: 'Escape in a submenu closes the whole menu',
    steps: [
      opened,
      hover('more'),
      keys('ArrowRight', '{ArrowRight}'),
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'Escape').popup).toBe('unmounted')
    },
  },
  {
    name: 'Escape in a submenu that closes alone closes only it',
    scene: { submenuOwnEscape: true },
    steps: [
      opened,
      hover('more'),
      keys('ArrowRight', '{ArrowRight}'),
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: OPEN,
        submenu: 'unmounted',
      })
    },
  },
  {
    name: 'not modal, a script moving focus from a submenu’s List to the page',
    scene: { modal: false },
    steps: [
      opened,
      hover('more'),
      keys('ArrowRight', '{ArrowRight}'),
      [
        'focus to the outside button',
        () => (byTestId('outside') as HTMLElement).focus(),
      ],
    ],
    premise: (today) => {
      // Both stay open, focus outside them
      expect(at(today, 'focus to the outside button')).toMatchObject({
        popup: OPEN,
        submenu: OPEN,
        focus: 'outside',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'submenu: true trigger-hover',
      ])
    },
  },

  // What's inside
  {
    name: 'a press on the menu’s Backdrop part, made interactive over the page, closes it',
    scene: { coveringBackdropPart: true },
    steps: [
      opened,
      [
        'pressed the backdrop part',
        () =>
          userEvent.click(byTestId('app') as Element, {
            position: { x: 300, y: 700 },
            force: true,
          }),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed the backdrop part').popup).toBe('unmounted')
    },
  },
  {
    name: 'not modal, a press on content the popup portals out is inside',
    scene: { modal: false, portaledContent: true },
    steps: [opened, click('portaled')],
    premise: (today) => {
      expect(at(today, 'portaled clicked').popup).toMatchObject(OPEN)
    },
  },
  {
    name: 'a dropdown menu nested in its popup: a press there is inside; one outside closes it',
    scene: { modal: false, nestedMenu: true },
    steps: [
      opened,
      click('nested-trigger'),
      click('nested-item'),
      click('outside'),
    ],
    premise: (today) => {
      expect(at(today, 'nested-trigger clicked').nestedPopup).toMatchObject(
        OPEN,
      )
      expect(at(today, 'nested-item clicked').popup).toMatchObject(OPEN)
      expect(at(today, 'outside clicked').popup).toBe('unmounted')
    },
  },
  {
    name: 'a Base UI popover nested in its popup: Escape in it closes it alone',
    scene: { modal: false, nestedPopover: true },
    steps: [
      opened,
      click('nested-trigger'),
      keys('Escape', '{Escape}'),
      keys('Escape again', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'nested-trigger clicked').nestedPopup).toMatchObject(
        OPEN,
      )
    },
    // The known edge on `MarkCounts` (`mark-outside.ts`), as ContextMenu's
    // (UI-784): our layer's marks and Base UI's are counted apart. While the
    // nested Base UI popover is open it marks our portal's container where
    // it marked Base UI's positioner; as it closes, it takes off the page's
    // mark our layer still holds. Base UI's popups read the mark, our layer
    // doesn't: Escape still closes the popover alone, then the menu
    flips: [
      {
        step: 'nested-trigger clicked',
        today: { marked: ['backdrop-part', 'page', 'positioner'] },
        ours: { marked: ['backdrop-part', 'div', 'page'] },
      },
      {
        step: 'Escape',
        today: { marked: ['backdrop-part', 'page'] },
        ours: { marked: ['backdrop-part'] },
      },
    ],
  },
  {
    name: 'Escape during a drag, focus on the popup itself: cancels the drag, the menu stays open',
    scene: { checkboxes: true },
    steps: [
      opened,
      ['popup focused', () => (byTestId('popup') as HTMLElement).focus()],
      dragged,
      keys('Escape', '{Escape}'),
      released,
    ],
    premise: (today) => {
      expect(at(today, 'dragged').pending.length).toBeGreaterThan(1)
      expect(at(today, 'Escape')).toMatchObject({ popup: OPEN, pending: [] })
    },
  },
  {
    name: 'Escape during a keyboard span: cancels the span, the menu stays open',
    scene: { checkboxes: true },
    steps: [
      opened,
      hover('cb-a'),
      keys('span', '{Shift>}{ArrowDown}{ArrowDown}'),
      keys('Escape', '{Escape}'),
      keys('Shift released', '{/Shift}'),
    ],
    premise: (today) => {
      expect(at(today, 'span').pending.length).toBeGreaterThan(0)
      expect(at(today, 'Escape')).toMatchObject({ popup: OPEN, pending: [] })
    },
  },
  {
    name: 'data-first content: a search filters it, Enter presses the row left',
    scene: { data: 'static' },
    steps: [opened, keys('searched', 'y'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'searched').rows).toEqual(['y'])
      expect(at(today, 'Enter').popup).toBe('unmounted')
    },
  },
  {
    name: 'async content: a search’s answer comes in, and shows',
    scene: { data: 'async' },
    steps: [opened, keys('searched', 'q'), pause('answered', 150)],
    premise: (today) => {
      expect(at(today, 'answered').rows).toEqual(['found-q'])
    },
  },
  {
    name: 'a subpage: a press opens it, Escape goes back, Escape again closes it',
    scene: { subpage: true },
    steps: [
      opened,
      click('page-trigger'),
      keys('Escape', '{Escape}'),
      keys('Escape again', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'page-trigger clicked').rows).toEqual(['p1', 'p2'])
      expect(at(today, 'Escape again').popup).toBe('unmounted')
    },
  },
  {
    name: 'row widths: measured, and again when it opens again',
    scene: { rowWidth: true },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      click('trigger', 'opened again'),
    ],
    premise: (today) => {
      expect(at(today, 'opened').rowWidth).toMatch(/px$/)
    },
  },

  // Focus
  {
    name: 'focus lost to the body from inside the popup (its button removed) goes to the popup',
    scene: { removable: true },
    steps: [
      opened,
      [
        'removable focused',
        () => (byTestId('removable') as HTMLElement).focus(),
      ],
      keys('Enter', '{Enter}'),
    ],
    premise: (today) => {
      expect(at(today, 'Enter')).toMatchObject({ popup: OPEN, focus: 'popup' })
    },
  },
  {
    name: 'an explicit finalFocus: Escape closes it, and focus goes there',
    scene: { finalFocus: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape').focus).toBe('final')
    },
  },
  {
    name: 'an explicit finalFocus: Tab closes it, focus goes there, and the Tab moves it on',
    scene: { finalFocus: true, modal: false },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab').popup).toBe('unmounted')
    },
  },

  // The handler contract
  {
    name: 'the consumer skipping the Trigger’s handlers: a click and Enter on it open nothing',
    scene: { modal: false, triggerHandlers: 'skip' },
    steps: [
      click('trigger', 'clicked'),
      focusOn('trigger'),
      keys('Enter', '{Enter}'),
    ],
    premise: (today) => {
      for (const step of ['clicked', 'Enter']) {
        expect(at(today, step).popup).toBe('unmounted')
      }
      expect(today.changes).toEqual([
        'trigger pointerdown',
        'trigger click',
        'trigger keydown',
        'trigger click',
      ])
    },
  },
  {
    name: 'a press that closes it firing no click, then one its render element’s onPointerDown skips: the click opens it',
    scene: { modal: false, renderSkip: true },
    steps: [
      ['skips off', () => (renderSkips.on = false)],
      opened,
      [
        'pressed, no click',
        () =>
          (byTestId('trigger') as Element).dispatchEvent(
            new PointerEvent('pointerdown', MOUSE),
          ),
      ],
      ['skips on', () => (renderSkips.on = true)],
      click('trigger', 'clicked'),
      ['skips off again', () => (renderSkips.on = false)],
    ],
    premise: (today) => {
      expect(at(today, 'pressed, no click').popup).not.toMatchObject(OPEN)
      expect(at(today, 'clicked').popup).toMatchObject(OPEN)
    },
  },
  {
    name: 'the consumer skipping the Popup’s and Positioner’s handlers: Escape on the popup',
    scene: { modal: false, handlers: 'skip' },
    steps: [
      opened,
      ['popup focused', () => (byTestId('popup') as HTMLElement).focus()],
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      // It closes at the document, after the Positioner's handler
      expect(at(today, 'Escape').popup).toBe('unmounted')
      expect(today.changes.slice(-3)).toEqual([
        'popup keydown',
        'positioner keydown',
        'root: false escape-key',
      ])
    },
  },
  {
    name: 'the consumer preventing the default on the Popup and Positioner: Escape on the popup',
    scene: { modal: false, handlers: 'prevent' },
    steps: [
      opened,
      ['popup focused', () => (byTestId('popup') as HTMLElement).focus()],
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      // It closes, and the popup stops the key it closes on
      expect(at(today, 'Escape').popup).toBe('unmounted')
      expect(today.changes.slice(-2)).toEqual([
        'popup keydown',
        'root: false escape-key',
      ])
    },
  },

  // More
  {
    name: 'a Base UI handle on the root, opened by a detached Base UI trigger (payload P); its second press closes it and its click opens it again',
    scene: { modal: false, baseUIHandle: true },
    steps: [click('detached'), click('detached', 'detached clicked again')],
    premise: (today) => {
      // Placed against the detached trigger, which names it; the List has
      // focus. Its second press is an outside press (it isn't one of the
      // menu's), then its click opens it again
      expect(at(today, 'detached clicked')).toMatchObject({
        popup: { at: [215, 231] },
        focus: 'list',
        detached: { expanded: 'true', popupOpen: true },
        trigger: { expanded: 'false' },
      })
      expect(at(today, 'detached clicked again').popup).toMatchObject(OPEN)
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false outside-press',
        'root: true trigger-press',
      ])
    },
    // Run with our handle (UI-786), whose first press is Base UI's handle's
    // to the field. Its second press closes it (`trigger-press`), focus back
    // on the detached trigger, as Base UI's popover has it: the outside
    // press and reopen recorded was the old DropdownMenu's bug
    flips: [
      {
        step: 'detached clicked again',
        today: {
          popup: { at: [215, 231] },
          focus: 'list',
          highlighted: 'a',
          detached: {
            expanded: 'true',
            haspopup: 'dialog',
            controlsPopup: true,
            popupOpen: true,
            pressed: true,
          },
          marked: ['backdrop-part', 'page'],
          hidden: ['arrow'],
          guards: 6,
          backdropPart: { 'data-open': '', 'data-closed': null },
          arrow: {
            'data-side': 'bottom',
            'data-align': 'center',
            'aria-hidden': 'true',
          },
          positioner: { 'data-side': 'bottom', 'data-align': 'center' },
          rows: ['a', 'b', 'more'],
          rowWidth: '36px',
        },
        ours: {
          popup: 'unmounted',
          focus: 'detached',
          highlighted: null,
          detached: {
            expanded: 'false',
            haspopup: 'dialog',
            controlsPopup: null,
            popupOpen: false,
            pressed: false,
          },
          marked: [],
          hidden: [],
          guards: 0,
          backdropPart: null,
          arrow: null,
          positioner: null,
          rows: [],
          rowWidth: null,
        },
      },
      {
        step: 'changes',
        today: [
          'root: true trigger-press',
          'root: false outside-press',
          'root: true trigger-press',
        ],
        ours: ['root: true trigger-press', 'root: false trigger-press'],
      },
    ],
  },
  {
    name: 'in a Base UI Dialog: Escape closes the menu alone',
    scene: { modal: false, inDialog: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        dialog: 'open',
        focus: 'trigger',
      })
    },
    // The portal-nesting change (as ContextMenu's, UI-784): our portal goes
    // to the body, not into the Base UI Dialog's portal (where Base UI's
    // popover portal nests), so the Dialog's whole portal (`div`) is marked
    // where its popup was
    flips: [
      {
        step: 'opened',
        today: {
          marked: ['backdrop-part', 'dialog', 'guard', 'guard', 'page'],
        },
        ours: { marked: ['backdrop-part', 'div', 'guard', 'guard', 'page'] },
      },
    ],
  },
  {
    name: 'in a Base UI Dialog: Escape the Popup’s consumer skips closes the Dialog too, the menu with it',
    scene: { modal: false, inDialog: true, handlers: 'skip' },
    steps: [
      opened,
      ['popup focused', () => (byTestId('popup') as HTMLElement).focus()],
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        dialog: 'closed',
      })
    },
    // The portal-nesting change (as ContextMenu's, UI-784): our portal goes
    // to the body, not into the Base UI Dialog's portal (where Base UI's
    // popover portal nests), so the Dialog's whole portal (`div`) is marked
    // where its popup was
    flips: [
      ...['opened', 'popup focused'].map((step) => ({
        step,
        today: {
          marked: ['backdrop-part', 'dialog', 'guard', 'guard', 'page'],
        },
        ours: { marked: ['backdrop-part', 'div', 'guard', 'guard', 'page'] },
      })),
    ],
  },
  {
    name: 'in a Base UI Dialog: a press on an empty area of the dialog closes the menu (an outside press), the Dialog stays open',
    scene: { modal: false, inDialog: true },
    steps: [
      opened,
      [
        'pressed the dialog',
        async () => {
          const dialog = byTestId('dialog') as Element
          // The press reaches the dialog: its `pointerdown`, heard first
          const reached = (event: Event) => {
            if (event.target === dialog) changes.push('dialog pointerdown')
          }
          document.addEventListener('pointerdown', reached, true)
          try {
            await userEvent.click(dialog, {
              position: { x: 90, y: 75 },
              force: true,
            })
          } finally {
            document.removeEventListener('pointerdown', reached, true)
          }
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed the dialog')).toMatchObject({
        popup: 'unmounted',
        dialog: 'open',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'dialog pointerdown',
        'root: false outside-press',
      ])
    },
    // The portal-nesting change (as ContextMenu's, UI-784): our portal goes
    // to the body, not into the Base UI Dialog's portal (where Base UI's
    // popover portal nests), so the Dialog's whole portal (`div`) is marked
    // where its popup was
    flips: [
      {
        step: 'opened',
        today: {
          marked: ['backdrop-part', 'dialog', 'guard', 'guard', 'page'],
        },
        ours: { marked: ['backdrop-part', 'div', 'guard', 'guard', 'page'] },
      },
    ],
  },
  {
    name: 'right to left, in Base UI’s DirectionProvider: a submenu at its inline end opens to the left of the popup',
    scene: { rtl: true },
    steps: [opened, hover('more')],
    premise: (today) => {
      const sample = at(today, 'more hovered') as {
        popup: { at: number[] }
        submenu: { at: number[] }
        submenuPositioner: Record<string, string>
      }
      expect(sample.submenuPositioner['data-side']).toBe('inline-end')
      // It's 120 wide
      expect((sample.submenu.at[0] as number) + 120).toBeLessThanOrEqual(
        sample.popup.at[0] as number,
      )
    },
  },
  {
    name: 'a disabled trigger: a click opens nothing',
    scene: { disabledTrigger: true },
    steps: [
      click('trigger', 'clicked'),
      focusOn('trigger'),
      keys('Enter', '{Enter}'),
    ],
    premise: (today) => {
      for (const step of ['clicked', 'Enter']) {
        expect(at(today, step).popup).toBe('unmounted')
      }
      expect(today.changes).toEqual([])
    },
  },
  {
    name: 'a trigger rendered as a <div>: a click opens it; Enter and Space on it don’t',
    scene: { modal: false, divTrigger: true },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      focusOn('trigger'),
      keys('Enter', '{Enter}'),
      keys('Escape again', '{Escape}'),
      focusOn('trigger'),
      keys('Space', ' '),
    ],
    premise: (today) => {
      expect(at(today, 'opened').popup).toMatchObject(OPEN)
      for (const step of ['Enter', 'Space']) {
        expect(at(today, step)).toMatchObject({
          popup: 'unmounted',
          focus: 'trigger',
        })
      }
    },
  },
  {
    name: 'kept mounted: closing completes (onOpenChangeComplete), actionsRef.close() closes it',
    scene: { modal: false, keepMounted: true },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      pause('settled', 100),
      click('trigger', 'opened again'),
      ['closed by its actions', () => act(() => actions.current?.close())],
      pause('settled again', 100),
    ],
    premise: (today) => {
      expect(at(today, 'settled').popup).toBe('closed')
      expect(at(today, 'settled again').popup).toBe('closed')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'complete: true',
        'root: false escape-key',
        'complete: false',
        'root: true trigger-press',
        'complete: true',
        'root: false imperative-action',
        'complete: false',
      ])
    },
  },
]

describe('today’s DropdownMenu, pinned before it moves onto our own layer', () => {
  // On our own layer, its trigger and submenus too (their portals and focus
  // guards say)
  it('runs on our own layer, its trigger and submenus too', async () => {
    await resetBrowserPointer()
    const view = render(<Version scene={{}} />)
    await settle()
    await opened[1]()
    await settle()
    await hover('more')[1]()
    await settle()
    expect([
      document.querySelectorAll('[data-base-ui-portal]').length,
      document.querySelectorAll('[data-layer-portal]').length,
      // Our trigger's mark of Base UI's click trigger
      byTestId('trigger')?.hasAttribute('data-base-ui-click-trigger'),
      document.querySelectorAll('[data-base-ui-focus-guard]').length,
      document.querySelectorAll('[data-layer-focus-guard]').length > 0,
    ]).toEqual([0, 2, true, 0, true])
    view.unmount()
    view.container.remove()
    await settle()
  })

  for (const script of scripts) {
    if (script.skipped) {
      // Its snapshot kept, under its name (`skipped` says why)
      it.skip(script.name, () => {})
      continue
    }
    it(script.name, async () => {
      const result = await run(script)
      const today = asToday(result, script.flips ?? [])
      script.premise(today)
      expect(transcript(today)).toMatchSnapshot()
    })
  }

  // The change UI-785 makes: a touch outside closes it as it taps (Base
  // UI's popover's), not as it touches down (the old root's)
  it('a touch outside, not modal: it stays open as it touches down, and closes as it taps', async () => {
    const touch = { ...MOUSE, pointerType: 'touch' }
    const result = await run({
      scene: { modal: false },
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
    expect(at(result, 'touched down outside').popup).toMatchObject(OPEN)
    expect(at(result, 'tapped').popup).toBe('unmounted')
    expect(result.changes).toEqual([
      'root: true trigger-press',
      'root: false outside-press',
    ])
  })

  // The change UI-785 makes: with two unrelated menus open, Escape closes
  // the one opened last alone (our layer stack's topmost, page-wide), not
  // both (Base UI's popovers each took the key at the document)
  it('two unrelated menus open, focus on the page: Escape closes the one opened last', async () => {
    changes = []
    await resetBrowserPointer()
    const menu = (id: string) => (
      <DropdownMenu.Root modal={false} defaultOpen onOpenChange={record(id)}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid={`${id}-popup`}>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>{id}</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
    const view = render(menu('first'))
    await settle()
    view.rerender(
      <>
        {menu('first')}
        {menu('second')}
      </>,
    )
    await settle()
    // Focus on the page, in neither menu
    ;(document.activeElement as HTMLElement | null)?.blur()
    await userEvent.keyboard('{Escape}')
    await settle()
    const outcome = [
      ...['first', 'second'].map((id) =>
        byTestId(`${id}-popup`) ? `${id} open` : `${id} closed`,
      ),
      ...changes,
    ]
    view.unmount()
    view.container.remove()
    await settle()
    // The old DropdownMenu: both closed
    expect(outcome).toEqual([
      'first open',
      'second closed',
      'second: false escape-key',
    ])
  })

  // UI-787: the marks go as the close starts, its backdrop's too (it stays,
  // cut out, while the popup exits), as Base UI's took them off: today's
  // DropdownMenu on Base UI's popover had none marked mid-exit (checked on the
  // tree before its switch)
  it('modal, closing with an exit transition: nothing marked while it exits', async () => {
    const style = document.createElement('style')
    style.textContent =
      '[data-testid="popup"] { transition: opacity 400ms linear; } [data-testid="popup"][data-ending-style] { opacity: 0; }'
    document.head.append(style)
    const exiting: unknown[] = []
    try {
      const result = await run({
        steps: [
          opened,
          keys('Escape', '{Escape}'),
          [
            'exiting',
            () => {
              exiting.push(
                byTestId('popup')?.hasAttribute('data-ending-style'),
                markedElements(),
              )
            },
          ],
          [
            'exited',
            () => act(() => new Promise<void>((done) => setTimeout(done, 600))),
          ],
        ],
      })
      expect(at(result, 'opened').marked).toContain('backdrop')
      expect(exiting).toEqual([true, []])
      expect(at(result, 'exited').popup).toBe('unmounted')
    } finally {
      style.remove()
    }
  })

  // UI-787: in \`pointerdown\` mode, a click outside no press made (a
  // script's \`click()\`, a key's) closes it, as Base UI's popover's click
  // did: today's DropdownMenu closed with \`outside-press\` (checked on the tree
  // before its switch)
  it('a click outside no press made closes it, outside-press', async () => {
    const result = await run({
      scene: { modal: false },
      steps: [
        opened,
        [
          'clicked outside, no press',
          () => (byTestId('outside') as HTMLElement).click(),
        ],
      ],
    })
    expect(at(result, 'opened').popup).toMatchObject(OPEN)
    expect(at(result, 'clicked outside, no press').popup).toBe('unmounted')
    expect(result.changes.at(-1)).toBe('root: false outside-press')
    expect(
      result.changes.filter((change) => change.startsWith('root: false')),
    ).toHaveLength(1)
  })

  // UI-787: a <label> in the popup clicking a control outside closes it
  // (Base UI's "intentional" click: a press released inside, then a click
  // outside), and focus goes to the control, as today's DropdownMenu on Base
  // UI's popover did (checked on the tree before its switch)
  it('a label in the popup clicking an input outside closes it, outside-press, focus on the input', async () => {
    changes = []
    await resetBrowserPointer()
    const view = render(
      <div>
        <DropdownMenu.Root onOpenChange={record('root')}>
          <DropdownMenu.Trigger
            data-testid="label-trigger"
            style={{
              position: 'fixed',
              top: 100,
              left: 20,
              width: 100,
              height: 100,
            }}
          >
            DropdownMenu
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup data-testid="label-popup">
                <label
                  htmlFor="label-input"
                  data-testid="label"
                  style={{ display: 'block', padding: 8 }}
                >
                  name
                </label>
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.Item>row</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <input
          id="label-input"
          data-testid="label-input"
          style={{ position: 'fixed', top: 700, left: 300 }}
        />
      </div>,
    )
    await settle()
    await userEvent.click(byTestId('label-trigger') as Element)
    await settle()
    expect(byTestId('label-popup')).toHaveAttribute('data-open')
    await userEvent.click(byTestId('label') as Element)
    await settle()
    expect(byTestId('label-popup')?.hasAttribute('data-open') ?? false).toBe(
      false,
    )
    expect(document.activeElement).toBe(byTestId('label-input'))
    expect(changes.at(-1)).toBe('root: false outside-press')
    expect(
      changes.filter((change) => change.startsWith('root: false')),
    ).toHaveLength(1)
    view.unmount()
    view.container.remove()
    await settle()
  })
})
