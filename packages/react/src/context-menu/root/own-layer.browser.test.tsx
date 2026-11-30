import { DirectionProvider } from '@base-ui/react/direction-provider'
import { act, render } from '@testing-library/react'
import type * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import {
  backdrop,
  hiddenElements,
  markedElements,
  scrollLocked,
} from '../../internal/popup-menu/layer/test-helpers.js'
import { LAYER_COVERING_POPOVER } from '../../internal/popup-menu/shell/layer-kinds.js'
import { ContextMenu } from '../index.js'
import { ContextMenuRootOfKind } from './root.js'

// ============================================================================
// The shared menu parts on our own layer (UI-774): today's ContextMenu (its
// root on Base UI's popover, `POPOVER`) against the same ContextMenu with its
// root on our own (`LAYER_COVERING_POPOVER`, the kind UI-784 moves it to),
// with the same trigger, parts, page and script. Today's result is asserted
// first, then ours must match it whole; the one change UI-784 lists (a touch
// outside) is asserted apart, each way.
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
}

let changes: string[] = []

const record =
  (level: string) => (open: boolean, details: { reason: string }) => {
    changes.push(`${level}: ${open} ${details.reason}`)
  }

function Menu(props: { scene: Scene; children: React.ReactNode }) {
  const { scene } = props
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
          <ContextMenu.Popup data-testid="popup" style={{ width: 140 }}>
            <ContextMenu.Arrow data-testid="arrow" />
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.Item data-testid="a">A</ContextMenu.Item>
                <ContextMenu.Item data-testid="b">B</ContextMenu.Item>
                {props.children}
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

function Today(props: { scene: Scene }) {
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

function OnOwnLayer(props: { scene: Scene }) {
  return (
    <Page scene={props.scene}>
      <ContextMenuRootOfKind
        kind={LAYER_COVERING_POPOVER}
        modal={props.scene.modal}
        closeOnOutsidePress={props.scene.closeOnOutsidePress}
        dragSelection={props.scene.checkboxes ? 'keep' : undefined}
        onOpenChange={record('root')}
      >
        <Menu scene={props.scene}>
          <Submenu scene={props.scene} />
        </Menu>
      </ContextMenuRootOfKind>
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
   * A known difference in the marks on the page (`marked`), which the
   * comparison leaves out and this asserts.
   */
  readonly knownMarks?: (today: Result, ours: Result) => void
}

interface Result {
  readonly samples: readonly (readonly [string, Sample])[]
  readonly changes: readonly string[]
}

const withoutMarks = (result: Result) => ({
  ...result,
  samples: result.samples.map(([name, { marked, ...sample }]) => [
    name,
    sample,
  ]),
})

const settle = () =>
  act(async () => {
    for (let index = 0; index < 4; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

async function run(
  Version: React.ComponentType<{ scene: Scene }>,
  script: Pick<Script, 'scene' | 'steps'>,
): Promise<Result> {
  changes = []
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
    // The known edge on `MarkCounts` (`mark-outside.ts`): our layer's marks
    // and Base UI's are counted apart. While the nested Base UI popover is
    // open it marks our portal's container where it marks Base UI's
    // positioner; as it closes, it takes off the page's mark our layer
    // still holds. Base UI's popups read the mark, our layer doesn't: the
    // press outside still closes it, as today's
    knownMarks: (today, ours) => {
      const marks = (result: Result) =>
        result.samples.map(([name, sample]) => [name, sample.marked])
      expect(marks(today)).toEqual([
        ['opened', ['backdrop-part', 'page']],
        ['nested-trigger clicked', ['backdrop-part', 'page', 'positioner']],
        ['nested-item clicked', ['backdrop-part', 'page']],
        ['outside clicked', []],
      ])
      expect(marks(ours)).toEqual([
        ['opened', ['backdrop-part', 'page']],
        ['nested-trigger clicked', ['backdrop-part', 'div', 'page']],
        ['nested-item clicked', ['backdrop-part']],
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
    name: 'Tab in the popup',
    steps: [opened, keys('Tab', '{Tab}')],
    premise: () => {},
  },
]

describe('the shared menu parts on our own layer against today’s ContextMenu', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      const today = await run(Today, script)
      const ours = await run(OnOwnLayer, script)
      script.premise(today)
      if (script.knownMarks) {
        script.knownMarks(today, ours)
        expect(withoutMarks(ours)).toEqual(withoutMarks(today))
      } else {
        expect(ours).toEqual(today)
      }
    })
  }

  // Which layer each version runs on: its portals say
  it('runs today on Base UI’s popover, and on our own layer with our kind, submenus too', async () => {
    const portals: Record<string, number[]> = {}
    for (const [name, Version] of [
      ['today', Today],
      ['ours', OnOwnLayer],
    ] as const) {
      await resetBrowserPointer()
      const view = render(<Version scene={{}} />)
      await settle()
      await opened[1]()
      await settle()
      await hover('more')[1]()
      await settle()
      portals[name] = [
        document.querySelectorAll('[data-base-ui-portal]').length,
        document.querySelectorAll('[data-layer-portal]').length,
      ]
      view.unmount()
      view.container.remove()
      await settle()
    }
    // Base UI's portals, ours: the menu's and its submenu's
    expect(portals).toEqual({ today: [2, 0], ours: [0, 2] })
  })

  // The change UI-784 lists: a touch outside closes it as it taps or moves
  // away (Base UI's popover), not as it touches down (today's root)
  it('a touch outside: today it closes as it touches down; on our own layer, as it taps', async () => {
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
    const today = await run(Today, script)
    expect(at(today, 'touched down outside').popup).toBe('unmounted')
    expect(today.changes.at(-1)).toBe('root: false outside-press')
    const ours = await run(OnOwnLayer, script)
    expect(at(ours, 'touched down outside').popup).toMatchObject(OPEN)
    expect(at(ours, 'tapped').popup).toBe('unmounted')
    expect(ours.changes.at(-1)).toBe('root: false outside-press')
  })
})
