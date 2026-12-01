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
  backdrop,
  hiddenElements,
  markedElements,
  scrollLocked,
} from '../../internal/popup-menu/layer/test-helpers.js'
import { createVanillaQueryLoader } from '../../loaders/vanilla.js'
import { ContextMenu } from '../index.js'

// ============================================================================
// ContextMenu on our own popup layer (UI-784) against today's, the one on
// Base UI's popover. UI-774 ran each script on both, today's first, and
// found them the same; UI-784 recorded today's results whole (the snapshot,
// one line per step) before it switched, and the switched ContextMenu must
// match them, with the facts of today's each script asserts (`premise`).
// What UI-784 changes is asserted apart: a touch outside, Escape with two
// unrelated menus open, and the marks a Base UI popup inside ours leaves.
//
// THE SNAPSHOT IS TODAY'S: today's ContextMenu on Base UI's popover,
// recorded before the switch. Never update it with `-u`: a mismatch is a
// change of behaviour to fix, or to assert apart and list in a changeset.
// `own-layer.snapshot.test.ts` fails if it's rewritten.
//
// UI-787 round 1 recorded all 30 again, once `settle()` committed the
// loader's answers apart from its frames (the List's row width had raced
// them): this harness on a `git archive` of a05e3f53, its root
// `ContextMenuRootOfKind` on `POPOVER` (today's), its known marks not
// asserted (still left out of the transcript), its tests after the scripts
// left out, into an empty snapshot, then matched twice more. Only the async
// script's row widths changed (`opened` and `searched`: `9px`, a frame
// before its rows were measured, now `44px` and `52px`).
// ============================================================================

interface Scene {
  modal?: boolean
  closeOnOutsidePress?: 'click' | 'pointerdown'
  /** Escape in the submenu closes it alone. */
  submenuOwnEscape?: boolean
  /** The submenu's list starts level with its trigger (`list-start`). */
  listStart?: boolean
  /** In Base UI's `DirectionProvider`, right to left. */
  rtl?: boolean
  /** The menu's `Backdrop` part covers the page, made interactive. */
  coveringBackdropPart?: boolean
  /** The popup's content has a button it portals out to the body. */
  portaledContent?: boolean
  /** The popup's content has a dropdown menu of its own. */
  nestedMenu?: boolean
  /** Checkbox rows `cb-a` … `cb-c`, and a drag across them selects them. */
  checkboxes?: boolean
  /**
   * Its Surface data-first, with an Input: rows `x` and `y` (`static`), or
   * those and a loader's (`async`), whose answer comes 50 ms after a search.
   */
  data?: 'static' | 'async'
  /** A subpage (`page-trigger` opens it), its rows `p1` and `p2`. */
  subpage?: boolean
  /** The List measures its rows' width (`--row-width`). */
  rowWidth?: boolean
  /** A button in the popup that a press removes (`removable`). */
  removable?: boolean
  /** The popup's `finalFocus`: the page's `final` button. */
  finalFocus?: boolean
}

let changes: string[] = []

function item(value: string): ItemDef {
  return {
    kind: 'item',
    value,
    render: ({ props }) => (
      <ContextMenu.Item {...props} data-testid={value}>
        {value}
      </ContextMenu.Item>
    ),
  }
}

/** Where an explicit `finalFocus` sends focus as it closes. */
const finalFocusRef = React.createRef<HTMLButtonElement>()

/** A button that removes itself when pressed, focus with it. */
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

/** A data-first List's rows. */
function DataRows() {
  const list = ContextMenu.useDataList()
  return <>{list.nodes.map(list.renderNode)}</>
}

/** The async loader's answers, given by `settle()`. */
const pendingAnswers: Array<() => void> = []

/** The data-first Surface's props, its loader made once. */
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

const record =
  (level: string) => (open: boolean, details: { reason: string }) => {
    changes.push(`${level}: ${open} ${details.reason}`)
  }

function Menu(props: { scene: Scene; children: React.ReactNode }) {
  const { scene } = props
  const data = useData(scene.data)
  return (
    <>
      <ContextMenu.Trigger
        data-testid="trigger"
        style={{ position: 'fixed', top: 0, left: 0, width: 400, height: 400 }}
      />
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
      <ContextMenu.Portal>
        <ContextMenu.Backdrop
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
        <ContextMenu.Positioner data-testid="positioner">
          <ContextMenu.Popup
            data-testid="popup"
            style={{ width: 140 }}
            finalFocus={scene.finalFocus ? finalFocusRef : undefined}
          >
            <ContextMenu.Arrow data-testid="arrow" />
            {scene.removable && <Removable />}
            <ContextMenu.Surface {...data}>
              {scene.data && (
                <ContextMenu.Input aria-label="Search" data-testid="input" />
              )}
              <ContextMenu.List measureRowWidth={scene.rowWidth}>
                {scene.data && <DataRows />}
                {!scene.data && (
                  <>
                    <ContextMenu.Item data-testid="a">A</ContextMenu.Item>
                    <ContextMenu.Item data-testid="b">
                      {scene.rowWidth ? 'A much longer row' : 'B'}
                    </ContextMenu.Item>
                    {props.children}
                  </>
                )}
                {scene.subpage && (
                  <ContextMenu.SubpageTrigger
                    targetPageId="page"
                    data-testid="page-trigger"
                  >
                    Page
                  </ContextMenu.SubpageTrigger>
                )}
                {scene.checkboxes &&
                  CHECKBOXES.map((name) => (
                    <ContextMenu.CheckboxItem
                      key={name}
                      data-testid={`cb-${name}`}
                      onCheckedChange={(checked) =>
                        changes.push(`cb-${name}: ${checked}`)
                      }
                    >
                      {name}
                    </ContextMenu.CheckboxItem>
                  ))}
              </ContextMenu.List>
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
            </ContextMenu.Surface>
            {scene.subpage && (
              <ContextMenu.Subpage pageId="page">
                <ContextMenu.Surface>
                  <ContextMenu.List>
                    <ContextMenu.Item data-testid="p1">P1</ContextMenu.Item>
                    <ContextMenu.Item data-testid="p2">P2</ContextMenu.Item>
                  </ContextMenu.List>
                </ContextMenu.Surface>
              </ContextMenu.Subpage>
            )}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </>
  )
}

function Submenu(props: { scene: Scene }) {
  const { scene } = props
  return (
    <ContextMenu.Submenu
      onOpenChange={record('submenu')}
      closeRootOnEsc={!scene.submenuOwnEscape}
    >
      <ContextMenu.SubmenuTrigger data-testid="more">
        More
      </ContextMenu.SubmenuTrigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner
          data-testid="submenu-positioner"
          align={scene.listStart ? 'list-start' : undefined}
          side={scene.rtl ? 'inline-end' : undefined}
        >
          <ContextMenu.Popup data-testid="submenu" style={{ width: 120 }}>
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.Item data-testid="c">C</ContextMenu.Item>
                <ContextMenu.Item data-testid="d">D</ContextMenu.Item>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Submenu>
  )
}

function Page(props: { scene: Scene; children: React.ReactNode }) {
  // Taller than the viewport, so a scroll lock shows
  const page = (
    <div data-testid="app" style={{ height: 3000 }}>
      {props.children}
    </div>
  )
  return props.scene.rtl ? (
    <DirectionProvider direction="rtl">{page}</DirectionProvider>
  ) : (
    page
  )
}

function Member(props: { scene: Scene }) {
  return (
    <Page scene={props.scene}>
      <ContextMenu.Root
        modal={props.scene.modal}
        closeOnOutsidePress={props.scene.closeOnOutsidePress}
        dragSelection={props.scene.checkboxes ? 'keep' : undefined}
        onOpenChange={record('root')}
      >
        <Menu scene={props.scene}>
          <Submenu scene={props.scene} />
        </Menu>
      </ContextMenu.Root>
    </Page>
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

/** `names`' values on the element with `id`, `null` while it isn't there. */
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
  return active.tagName.toLowerCase()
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
    scrollLocked: scrollLocked(),
    backdrop: backdrop(null),
    marked: markedElements(),
    nestedPopup: Boolean(byTestId('nested-popup')),
    // The backdrop and arrow parts, as the shared parts render them
    backdropPart: attributesOf('backdrop-part', ['data-open', 'data-closed']),
    arrow: attributesOf('arrow', ['data-side', 'data-align', 'aria-hidden']),
    positioner: attributesOf('positioner', ['data-side', 'data-align']),
    submenuPositioner: attributesOf('submenu-positioner', [
      'data-side',
      'data-align',
    ]),
    hidden: hiddenElements(document, { guards: false }),
    pending: CHECKBOXES.filter((name) =>
      byTestId(`cb-${name}`)?.hasAttribute('data-pending'),
    ),
    // The root popup's rows, by test id, as they show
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

interface Script {
  readonly name: string
  readonly scene?: Scene
  readonly steps: readonly Step[]
  readonly premise: (today: Result) => void
  /**
   * The marks on the page (`marked`), which its snapshot leaves out (a
   * known difference when UI-784 recorded it) and this asserts.
   */
  readonly knownMarks?: (result: Result) => void
}

interface Result {
  readonly samples: readonly (readonly [string, Sample])[]
  readonly changes: readonly string[]
}

const withoutMarks = (result: Result): Result => ({
  ...result,
  samples: result.samples.map(([name, { marked, ...sample }]) => [
    name,
    sample,
  ]),
})

/** A result as text: a line per step, then its open changes. */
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

async function run(
  Version: React.ComponentType<{ scene: Scene }>,
  script: Pick<Script, 'scene' | 'steps'>,
): Promise<Result> {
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
  // Its container goes too, so the next run's page is the same
  view.container.remove()
  await settle()
  return { samples, changes: [...changes] }
}

const at = (result: Result, name: string): Sample => {
  const found = result.samples.find(([step]) => step === name)
  if (!found) throw new Error(`no step ${name}`)
  return found[1]
}

// Real input. While the menu is open, its modal backdrop covers the
// trigger: `force` skips Playwright's hit-target check
const rightClick = (name: string, x: number, y: number): Step => [
  name,
  () =>
    userEvent.click(byTestId('trigger') as Element, {
      button: 'right',
      position: { x, y },
      force: true,
    }),
]
const opened: Step = rightClick('opened', 150, 200)
const keys = (name: string, text: string): Step => [
  name,
  () => userEvent.keyboard(text),
]
const click = (id: string): Step => [
  `${id} clicked`,
  () => userEvent.click(byTestId(id) as Element, { force: true }),
]
const hover = (id: string): Step => [
  `${id} hovered`,
  () => userEvent.hover(byTestId(id) as Element),
]

const OPEN = { at: expect.any(Array) }
const CHECKBOXES = ['a', 'b', 'c'] as const

/** Focus on the popup itself, not its List. */
const popupFocused: Step = [
  'popup focused',
  () => (byTestId('popup') as HTMLElement).focus(),
]

/** A mouse drag from `cb-a` to `cb-c`, left pressed. */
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
    // Where it was, if the menu closed under it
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
const MOUSE = {
  pointerType: 'mouse',
  bubbles: true,
  cancelable: true,
  isPrimary: true,
  button: 0,
  detail: 1,
}

const scripts: Script[] = [
  {
    name: 'a right-click opens it at the cursor, modal: the page locked, a backdrop over it, the rest marked',
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        scrollLocked: true,
        backdrop: 'full',
      })
      expect(today.changes).toEqual(['root: true trigger-context-menu'])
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
    name: 'the keyboard: arrows move the highlight, Enter presses the row and closes it',
    steps: [opened, keys('ArrowDown', '{ArrowDown}'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'ArrowDown').highlighted).toBe('b')
      expect(at(today, 'Enter').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false item-press')
    },
  },
  {
    name: 'Escape closes it',
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false escape-key')
    },
  },
  {
    name: 'a click on a row closes it',
    steps: [opened, click('a')],
    premise: (today) => {
      expect(at(today, 'a clicked').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false item-press')
    },
  },
  {
    name: 'a press outside (on the backdrop) closes it as it goes down',
    steps: [
      opened,
      [
        'pressed outside',
        () =>
          userEvent.click(byTestId('trigger') as Element, {
            position: { x: 30, y: 30 },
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
    name: 'a press on the menu’s Backdrop part, made interactive over the page, closes it as it goes down',
    scene: { coveringBackdropPart: true },
    steps: [
      opened,
      [
        'pressed the backdrop part',
        () => {
          expect(
            document.elementFromPoint(30, 30)?.getAttribute('data-testid'),
          ).toBe('backdrop-part')
          return userEvent.click(byTestId('trigger') as Element, {
            position: { x: 30, y: 30 },
            force: true,
          })
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed the backdrop part').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'not modal, a press on content the popup portals out is inside',
    scene: { modal: false, portaledContent: true },
    steps: [opened, click('portaled')],
    premise: (today) => {
      expect(at(today, 'portaled clicked').popup).toMatchObject(OPEN)
      expect(today.changes).toEqual(['root: true trigger-context-menu'])
    },
  },
  {
    name: 'a press in a menu nested in its popup is inside',
    scene: { modal: false, nestedMenu: true },
    steps: [
      opened,
      click('nested-trigger'),
      click('nested-item'),
      click('outside'),
    ],
    premise: (today) => {
      expect(at(today, 'nested-trigger clicked')).toMatchObject({
        popup: OPEN,
        nestedPopup: true,
      })
      expect(at(today, 'nested-item clicked').nestedPopup).toBe(false)
      expect(at(today, 'nested-item clicked').popup).toMatchObject(OPEN)
      expect(at(today, 'outside clicked').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-context-menu',
        'root: false outside-press',
      ])
    },
    // Today's, now the nested DropdownMenu is on our own layer too
    // (UI-785): the known edge on `MarkCounts` (`mark-outside.ts`), whose
    // marks a nested Base UI popover counted apart from our layer's, is gone
    knownMarks: (result) => {
      const marks = result.samples.map(([name, sample]) => [
        name,
        sample.marked,
      ])
      expect(marks).toEqual([
        ['opened', ['backdrop-part', 'page']],
        ['nested-trigger clicked', ['backdrop-part', 'page', 'positioner']],
        ['nested-item clicked', ['backdrop-part', 'page']],
        ['outside clicked', []],
      ])
    },
  },
  {
    name: 'not modal, a left press on its trigger’s area closes it',
    scene: { modal: false },
    steps: [
      opened,
      [
        'pressed the trigger',
        () =>
          userEvent.click(byTestId('trigger') as Element, {
            position: { x: 30, y: 30 },
          }),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed the trigger').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'not modal, a press on an element outside closes it',
    scene: { modal: false },
    steps: [opened, click('outside')],
    premise: (today) => {
      expect(at(today, 'outside clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'outside',
      })
      expect(today.changes.at(-1)).toBe('root: false outside-press')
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
      expect(at(today, 'released').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'a second right-click moves it to the new cursor',
    steps: [opened, rightClick('right-clicked again', 60, 90)],
    premise: (today) => {
      const { at: corner } = at(today, 'right-clicked again').popup as {
        at: number[]
      }
      expect(corner.map((value) => Math.abs(value - 60) < 31)).toEqual([
        true,
        true,
      ])
    },
  },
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
      expect(at(today, 'ArrowRight again').submenu).toMatchObject(OPEN)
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
      expect(at(today, 'ArrowRight').submenu).toMatchObject(OPEN)
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        submenu: 'unmounted',
      })
    },
  },
  {
    name: 'Escape in a submenu that closes alone closes only it, its trigger keeping the highlight',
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
        highlighted: 'more',
      })
    },
  },
  {
    name: 'a submenu whose list starts level with its trigger',
    scene: { listStart: true },
    steps: [opened, hover('more')],
    premise: (today) => {
      expect(at(today, 'more hovered')).toMatchObject({
        submenu: OPEN,
        submenuPositioner: { 'data-align': 'list-start' },
      })
    },
  },
  {
    name: 'the pointer moving from the submenu’s trigger to another row closes the submenu',
    steps: [opened, hover('more'), hover('a')],
    premise: (today) => {
      expect(at(today, 'a hovered')).toMatchObject({
        submenu: 'unmounted',
        highlighted: 'a',
      })
    },
  },
  {
    name: 'right to left, in Base UI’s DirectionProvider: a submenu at its inline end opens to the left',
    scene: { rtl: true },
    steps: [opened, hover('more')],
    premise: (today) => {
      const sample = at(today, 'more hovered') as {
        popup: { at: number[] }
        submenu: { at: number[] }
        submenuPositioner: Record<string, string>
      }
      expect(sample.submenuPositioner['data-side']).toBe('inline-end')
      expect(sample.submenu.at[0]).toBeLessThan(sample.popup.at[0] as number)
    },
  },
  {
    name: 'a press outside with a submenu open closes them both',
    scene: { modal: false },
    steps: [opened, hover('more'), click('outside')],
    premise: (today) => {
      expect(at(today, 'outside clicked')).toMatchObject({
        popup: 'unmounted',
        submenu: 'unmounted',
      })
    },
  },
  {
    name: 'Escape during a drag, focus on the popup itself: cancels the drag, the menu stays open',
    scene: { checkboxes: true },
    steps: [
      opened,
      popupFocused,
      dragged,
      keys('Escape', '{Escape}'),
      released,
    ],
    premise: (today) => {
      expect(at(today, 'popup focused').focus).toBe('popup')
      expect(at(today, 'dragged').pending.length).toBeGreaterThan(1)
      expect(at(today, 'Escape')).toMatchObject({
        popup: OPEN,
        pending: [],
        focus: 'popup',
      })
      expect(at(today, 'released').popup).toMatchObject(OPEN)
      expect(today.changes).toEqual(['root: true trigger-context-menu'])
    },
  },
  {
    name: 'Escape during a keyboard span, focus on the popup itself: cancels the span, the menu stays open',
    scene: { checkboxes: true },
    steps: [
      opened,
      hover('cb-a'),
      keys('span', '{Shift>}{ArrowDown}{ArrowDown}'),
      popupFocused,
      keys('Escape', '{Escape}'),
      keys('Shift released', '{/Shift}'),
    ],
    premise: (today) => {
      expect(at(today, 'cb-a hovered').highlighted).toBe('cb-a')
      expect(at(today, 'span').pending.length).toBeGreaterThan(0)
      expect(at(today, 'Escape')).toMatchObject({
        popup: OPEN,
        pending: [],
        focus: 'popup',
      })
      expect(at(today, 'Shift released').popup).toMatchObject(OPEN)
      expect(today.changes).toEqual(['root: true trigger-context-menu'])
    },
  },
  {
    name: 'data-first content: its rows show, a search filters them, Enter presses the one left',
    scene: { data: 'static' },
    steps: [opened, keys('searched', 'y'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'opened').rows).toEqual(['x', 'y'])
      expect(at(today, 'searched')).toMatchObject({
        rows: ['y'],
        highlighted: 'y',
        focus: 'input',
      })
      expect(at(today, 'Enter').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false item-press')
    },
  },
  {
    name: 'async content: a search’s answer comes in, and shows',
    scene: { data: 'async' },
    steps: [
      opened,
      keys('searched', 'q'),
      [
        'answered',
        () => new Promise<void>((resolve) => setTimeout(resolve, 150)),
      ],
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'answered')).toMatchObject({
        popup: OPEN,
        rows: ['found-q'],
      })
      expect(at(today, 'Escape').popup).toBe('unmounted')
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
      expect(at(today, 'page-trigger clicked')).toMatchObject({
        popup: OPEN,
        rows: ['p1', 'p2'],
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: OPEN,
        rows: ['a', 'b', 'more', 'page-trigger'],
      })
      expect(at(today, 'Escape again').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false escape-key')
    },
  },
  {
    name: 'row widths: the List measures its rows, and measures them again when it opens again',
    scene: { rowWidth: true },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      rightClick('opened again', 60, 90),
    ],
    premise: (today) => {
      expect(at(today, 'opened').rowWidth).toMatch(/px$/)
      expect(at(today, 'opened again').rowWidth).toBe(
        at(today, 'opened').rowWidth,
      )
    },
  },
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
      expect(at(today, 'removable focused').focus).toBe('removable')
      expect(at(today, 'Enter')).toMatchObject({ popup: OPEN, focus: 'popup' })
      expect(today.changes).toEqual(['root: true trigger-context-menu'])
    },
  },
  {
    name: 'an explicit finalFocus: Tab closes it (a focus-out), focus goes there, and the Tab moves it on',
    scene: { finalFocus: true },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'after-final',
      })
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
  },
  {
    name: 'an explicit finalFocus: Escape closes it, and focus goes there',
    scene: { finalFocus: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'final',
      })
    },
  },
  {
    name: 'Tab in the popup',
    steps: [opened, keys('Tab', '{Tab}')],
    premise: () => {},
  },
]

describe('the shared menu parts on our own layer against today’s ContextMenu', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      const result = await run(Member, script)
      script.premise(result)
      // Today's, whole (but its known marks), recorded before the switch
      script.knownMarks?.(result)
      expect(
        transcript(script.knownMarks ? withoutMarks(result) : result),
      ).toMatchSnapshot()
    })
  }

  // Which layer it runs on: its portals say (today, Base UI's two)
  it('runs on our own layer, its submenus too', async () => {
    await resetBrowserPointer()
    const view = render(<Member scene={{}} />)
    await settle()
    await opened[1]()
    await settle()
    await hover('more')[1]()
    await settle()
    // Ours: the menu's and its submenu's
    expect([
      document.querySelectorAll('[data-base-ui-portal]').length,
      document.querySelectorAll('[data-layer-portal]').length,
    ]).toEqual([0, 2])
    view.unmount()
    view.container.remove()
    await settle()
  })

  // The change UI-784 makes: with two unrelated menus open, Escape closes
  // the one opened last alone (our layer stack's topmost, page-wide), not
  // both (Base UI's popovers each took the key at the document)
  it('two unrelated menus open, focus on the page: Escape closes the one opened last', async () => {
    changes = []
    await resetBrowserPointer()
    const menu = (id: string) => (
      <ContextMenu.Root modal={false} defaultOpen onOpenChange={record(id)}>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup data-testid={`${id}-popup`}>
              <ContextMenu.Surface>
                <ContextMenu.List>
                  <ContextMenu.Item>{id}</ContextMenu.Item>
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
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
      describeFocus(),
      ...['first', 'second'].map((id) =>
        byTestId(`${id}-popup`) ? `${id} open` : `${id} closed`,
      ),
      ...changes,
    ]
    view.unmount()
    view.container.remove()
    await settle()
    // Today: both closed, focus on the body. Focus goes back where it was
    // as the second opened: the first's List
    expect(outcome).toEqual([
      'div',
      'first open',
      'second closed',
      'second: false escape-key',
    ])
  })

  // Not modal, a script moving focus from a submenu's List to the page: both
  // stay open, as Base UI's popover had it (today's ContextMenu, and
  // DropdownMenu's pin). UI-784's layer closed both; UI-785 has it back
  it('not modal, a script moving focus from a submenu’s List to the page: both stay open', async () => {
    const result = await run(Member, {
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
    })
    expect(at(result, 'focus to the outside button')).toMatchObject({
      popup: OPEN,
      submenu: OPEN,
      focus: 'outside',
    })
    expect(result.changes).toEqual([
      'root: true trigger-context-menu',
      'submenu: true trigger-hover',
    ])
  })

  // The change UI-784 makes: a touch outside closes it as it taps or moves
  // away (Base UI's popover's), not as it touches down (today's root's)
  it('a touch outside: it stays open as it touches down, and closes as it taps', async () => {
    const touch = { ...MOUSE, pointerType: 'touch' }
    const script: Pick<Script, 'scene' | 'steps'> = {
      scene: { modal: false },
      steps: [
        opened,
        [
          'touched down outside',
          () => {
            const outside = byTestId('outside') as Element
            outside.dispatchEvent(new PointerEvent('pointerdown', touch))
          },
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
    }
    // Today: closed as it touched down, `outside-press`
    const ours = await run(Member, script)
    expect(at(ours, 'touched down outside').popup).toMatchObject(OPEN)
    expect(at(ours, 'tapped').popup).toBe('unmounted')
    expect(ours.changes.at(-1)).toBe('root: false outside-press')
  })

  // UI-787: the marks go as the close starts, its backdrop's too (it stays,
  // cut out, while the popup exits), as Base UI's took them off: today's
  // ContextMenu on Base UI's popover had none marked mid-exit (checked on the
  // tree before its switch)
  it('modal, closing with an exit transition: nothing marked while it exits', async () => {
    const style = document.createElement('style')
    style.textContent =
      '[data-testid="popup"] { transition: opacity 400ms linear; } [data-testid="popup"][data-ending-style] { opacity: 0; }'
    document.head.append(style)
    const exiting: unknown[] = []
    try {
      const result = await run(Member, {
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
  // did: today's ContextMenu closed with \`outside-press\` (checked on the tree
  // before its switch)
  it('a click outside no press made closes it, outside-press', async () => {
    const result = await run(Member, {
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
  // outside), and focus goes to the control, as today's ContextMenu on Base
  // UI's popover did (checked on the tree before its switch)
  it('a label in the popup clicking an input outside closes it, outside-press, focus on the input', async () => {
    changes = []
    await resetBrowserPointer()
    const view = render(
      <div>
        <ContextMenu.Root onOpenChange={record('root')}>
          <ContextMenu.Trigger
            data-testid="label-trigger"
            style={{
              position: 'fixed',
              top: 100,
              left: 20,
              width: 100,
              height: 100,
            }}
          >
            ContextMenu
          </ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup data-testid="label-popup">
                <label
                  htmlFor="label-input"
                  data-testid="label"
                  style={{ display: 'block', padding: 8 }}
                >
                  name
                </label>
                <ContextMenu.Surface>
                  <ContextMenu.List>
                    <ContextMenu.Item>row</ContextMenu.Item>
                  </ContextMenu.List>
                </ContextMenu.Surface>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
        <input
          id="label-input"
          data-testid="label-input"
          style={{ position: 'fixed', top: 700, left: 300 }}
        />
      </div>,
    )
    await settle()
    await userEvent.click(byTestId('label-trigger') as Element, {
      button: 'right',
    })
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
