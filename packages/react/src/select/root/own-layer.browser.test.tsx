import { Dialog } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import {
  hiddenElements,
  markedElements,
  scrollLocked,
} from '../../internal/popup-menu/layer/test-helpers.js'
import { Select } from '../index.js'

// ============================================================================
// Select on our own popup layer (UI-787), against the Select it was on Base
// UI's popover, pinned whole before the switch (UI-776). Each script runs on
// the Select: its changes from that one first (`flips`, each asserted, then
// put back as it was), then the facts of the old one it asserts
// (`premise`), then its result whole, one line per step (the snapshot).
//
// THE SNAPSHOT IS THE OLD SELECT'S: on Base UI's popover, recorded through
// UI-776's seam before the switch, and it can't be recorded again. Never
// update it with `-u`: a mismatch is a change of behaviour to fix, or a
// flip to assert apart (`flips`) and list in the changeset.
// `own-layer.snapshot.test.ts` fails if it's rewritten.
// ============================================================================

interface Scene {
  modal?: boolean | 'trap-focus'
  closeOnOutsidePress?: 'click' | 'pointerdown'
  /** The Positioner's `alignItemWithTrigger` (its default, `true`). */
  align?: boolean
  /** The value it starts with (`defaultValue`), a row's. */
  defaultValue?: string | null
  multiple?: boolean
  /** The Trigger opens on hover, with these delays. */
  hover?: { delay?: number; closeDelay?: number }
  /** A search Input in the Surface; `hidden` until a key activates it. */
  input?: 'shown' | 'hidden'
  /** The trigger near the viewport's bottom edge. */
  nearEdge?: boolean
  /** In Base UI's `DirectionProvider`, right to left. */
  rtl?: boolean
  /** The Positioner's side, a logical one, with `align={false}`. */
  side?: 'inline-end'
  /** The Positioner's `sideOffset`: a gap between the trigger and it. */
  sideOffset?: number
  /** The Popup fades out as it closes (a CSS transition on its opacity). */
  exit?: boolean
  /** The consumer's `onKeyDown` on the Popup skips its Escape. */
  popupEscapeSkip?: boolean
  /** Scroll arrows in the Popup. */
  arrows?: boolean
  /** A row whose value is `null` (clears the value). */
  nullItem?: boolean
  /** Inside a Base UI `Field`, with its label and validation. */
  field?: { validationMode?: 'onBlur'; required?: boolean; disabled?: boolean }
  /** Inside a `<form>` with a submit and a reset button (`name="fruit"`). */
  form?: boolean
  disabled?: boolean
  /** The consumer's handlers on the Trigger skip its own. */
  triggerSkip?: boolean
  /**
   * The Trigger's `render` element, whose `onPointerDown` skips the
   * trigger's handling while `renderSkips.on`.
   */
  renderSkip?: boolean
  /** Inside an open, non-modal Base UI Dialog. */
  inDialog?: boolean
  /** Inside an open DropdownMenu's popup. */
  inMenu?: boolean
  /** Its portal kept mounted. */
  keepMounted?: boolean
  /**
   * Its rows: 8 of them, which fit below the trigger, or all 36, more than
   * the viewport holds (an aligned list then scrolls to its value).
   */
  long?: boolean
}

const FRUITS = [
  'apple',
  'banana',
  'cherry',
  'date',
  'elderberry',
  'fig',
  'grape',
  'honeydew',
  'kiwi',
  'lemon',
  'mango',
  'nectarine',
  'orange',
  'papaya',
  'quince',
  'raspberry',
  'strawberry',
  'tangerine',
  'ugli',
  'vanilla',
  'watermelon',
  'yuzu',
  'apricot',
  'blackberry',
  'cantaloupe',
  'durian',
  'feijoa',
  'guava',
  'jackfruit',
  'kumquat',
  'lime',
  'mulberry',
  'olive',
  'peach',
  'pear',
  'plum',
]

const label = (value: string) => value[0]?.toUpperCase() + value.slice(1)

/** The root's actions (`actionsRef`), for a script to call. */
const actions = React.createRef<Select.Root.Actions>()

const renderSkips = { on: false }
const RenderButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<'button'>
>(function RenderButton(props, ref) {
  return <button type="button" ref={ref} {...props} />
})

let changes: string[] = []
/** The form's submissions, as `FormData` entries. */
let submitted: string[] = []

const record =
  (level: string) => (open: boolean, details: { reason: string }) => {
    changes.push(`${level}: ${open} ${details.reason}`)
  }

const ROW_STYLE: React.CSSProperties = { height: 30, lineHeight: '30px' }

function Rows(props: { scene: Scene }) {
  return (
    <>
      {props.scene.nullItem && (
        <Select.Item value={null} data-testid="item-none" style={ROW_STYLE}>
          <Select.ItemLabel>None</Select.ItemLabel>
        </Select.Item>
      )}
      {(props.scene.long ? FRUITS : FRUITS.slice(0, 8)).map((value) => (
        <Select.Item
          key={value}
          value={value}
          data-testid={`item-${value}`}
          style={ROW_STYLE}
        >
          <Select.ItemLabel data-testid={`label-${value}`}>
            {label(value)}
          </Select.ItemLabel>
          <Select.ItemIndicator>✓</Select.ItemIndicator>
        </Select.Item>
      ))}
    </>
  )
}

function SelectOn(props: { scene: Scene }) {
  const { scene } = props
  const triggerSkip = scene.triggerSkip
    ? (event: React.SyntheticEvent) => {
        ;(
          event as unknown as { preventBaseUIHandler: () => void }
        ).preventBaseUIHandler()
        changes.push(`trigger ${event.type}`)
      }
    : undefined
  return (
    <Select.Root
      modal={scene.modal}
      closeOnOutsidePress={scene.closeOnOutsidePress}
      multiple={scene.multiple}
      disabled={scene.disabled}
      {...(scene.defaultValue !== undefined
        ? { defaultValue: scene.defaultValue }
        : {})}
      {...(scene.form ? { name: 'fruit' } : {})}
      {...(scene.field?.required ? { required: true } : {})}
      onOpenChange={record('root')}
      onValueChange={(value) => changes.push(`value: ${String(value)}`)}
      onValuesChange={(values) => changes.push(`values: ${values.join(',')}`)}
      onOpenChangeComplete={
        scene.keepMounted
          ? (open) => changes.push(`complete: ${open}`)
          : undefined
      }
      actionsRef={actions}
      // Its rows' labels, for the trigger's value before they mount
      items={[
        ...(scene.nullItem ? [{ value: null, label: 'None' }] : []),
        ...FRUITS.map((value) => ({ value, label: label(value) })),
      ]}
    >
      <Select.Trigger
        data-testid="trigger"
        // A real box, clear of the page's other elements
        style={{
          position: 'fixed',
          top: scene.nearEdge ? 866 : 300,
          left: scene.rtl ? 214 : 40,
          width: 160,
          height: 30,
        }}
        {...(scene.hover
          ? {
              openOnHover: true,
              delay: scene.hover.delay,
              closeDelay: scene.hover.closeDelay,
            }
          : {})}
        {...(triggerSkip
          ? {
              onPointerDown: triggerSkip,
              onClick: triggerSkip,
              onKeyDown: triggerSkip,
            }
          : {})}
        {...(scene.renderSkip
          ? {
              render: (
                <RenderButton
                  onPointerDown={(event) => {
                    if (!renderSkips.on) return
                    ;(
                      event as unknown as {
                        preventBaseUIHandler: () => void
                      }
                    ).preventBaseUIHandler()
                  }}
                />
              ),
            }
          : {})}
      >
        <Select.Value data-testid="value" placeholder="Fruit" />
      </Select.Trigger>
      <Select.Portal {...(scene.keepMounted ? { keepMounted: true } : {})}>
        <Select.Positioner
          data-testid="positioner"
          {...(scene.align === false ? { alignItemWithTrigger: false } : {})}
          {...(scene.side ? { side: scene.side } : {})}
          {...(scene.sideOffset ? { sideOffset: scene.sideOffset } : {})}
        >
          <Select.Popup
            data-testid="popup"
            {...(scene.popupEscapeSkip
              ? {
                  onKeyDown: (event: React.KeyboardEvent) => {
                    if (event.key !== 'Escape') return
                    ;(
                      event as unknown as { preventBaseUIHandler: () => void }
                    ).preventBaseUIHandler()
                    changes.push('popup: Escape skipped')
                  },
                }
              : {})}
            style={{
              display: 'flex',
              flexDirection: 'column',
              // At most the room the positioner leaves (its own height,
              // aligned)
              maxHeight: 'var(--available-height)',
              width: 160,
            }}
          >
            <Select.Surface
              style={{
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
                flex: 1,
              }}
            >
              {scene.arrows && (
                <Select.ScrollUpArrow data-testid="up-arrow">
                  ▲
                </Select.ScrollUpArrow>
              )}
              {scene.input && (
                <Select.Input
                  data-testid="input"
                  {...(scene.input === 'hidden'
                    ? { hideUntilActive: true }
                    : {})}
                />
              )}
              <Select.List
                data-testid="list"
                style={{ overflowY: 'auto', minHeight: 0, flex: 1 }}
              >
                <Rows scene={scene} />
              </Select.List>
              {scene.arrows && (
                <Select.ScrollDownArrow data-testid="down-arrow">
                  ▼
                </Select.ScrollDownArrow>
              )}
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

function Version(props: { scene: Scene }) {
  const { scene } = props
  let select = <SelectOn scene={scene} />
  if (scene.field) {
    select = (
      <Field.Root
        name="fruit"
        disabled={scene.field.disabled}
        validationMode={scene.field.validationMode}
        {...(scene.field.validationMode
          ? {
              validate: (value: unknown) => (value == null ? 'Pick one' : null),
            }
          : {})}
      >
        <Field.Label
          data-testid="label"
          style={{ position: 'fixed', top: 270, left: 40 }}
        >
          Fruit
        </Field.Label>
        {select}
      </Field.Root>
    )
  }
  if (scene.form) {
    select = (
      <form
        data-testid="form"
        onSubmit={(event) => {
          event.preventDefault()
          const entries = [...new FormData(event.currentTarget).entries()].map(
            ([key, value]) => `${key}=${String(value)}`,
          )
          submitted.push(entries.join('&') || '(empty)')
        }}
      >
        {select}
        <button
          type="submit"
          data-testid="submit"
          style={{ position: 'fixed', top: 600, left: 250 }}
        >
          Submit
        </button>
        <button
          type="reset"
          data-testid="reset"
          style={{ position: 'fixed', top: 640, left: 250 }}
        >
          Reset
        </button>
      </form>
    )
  }
  if (scene.inDialog) {
    select = (
      <Dialog.Root defaultOpen modal={false} onOpenChange={record('dialog')}>
        <Dialog.Portal>
          {/* A box of its own in the viewport, clear of the select, for a
              press on it */}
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
            {select}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }
  if (scene.inMenu) {
    select = (
      <DropdownMenu.Root defaultOpen modal={false}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup
              data-testid="menu"
              style={{
                position: 'fixed',
                top: 600,
                left: 250,
                width: 120,
                height: 80,
              }}
            >
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>menu row</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              {select}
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
      {select}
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
    </div>
  )
  return scene.rtl ? (
    <DirectionProvider direction="rtl">{page}</DirectionProvider>
  ) : (
    page
  )
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

const rounded = (rect: DOMRect) => [
  Math.round(rect.left),
  Math.round(rect.top),
  Math.round(rect.width),
  Math.round(rect.height),
]

function popupSample() {
  const popup = byTestId('popup')
  if (!popup) return 'unmounted'
  if (!popup.hasAttribute('data-open')) return 'closed'
  return { box: rounded(popup.getBoundingClientRect()) }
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
  return active.getAttribute('role') ?? active.tagName.toLowerCase()
}

function triggerSample() {
  const trigger = byTestId('trigger')
  if (!trigger) return null
  const labelledBy = trigger.getAttribute('aria-labelledby')
  const fieldLabel = byTestId('label')
  return {
    role: trigger.getAttribute('role'),
    expanded: trigger.getAttribute('aria-expanded'),
    haspopup: trigger.getAttribute('aria-haspopup'),
    // The element its `aria-controls` names, by test id
    controls: (() => {
      const id = trigger.getAttribute('aria-controls')
      if (id === null) return null
      const named = document.getElementById(id)
      return named ? (named.getAttribute('data-testid') ?? 'other') : 'none'
    })(),
    popupOpen: trigger.hasAttribute('data-popup-open'),
    pressed: trigger.hasAttribute('data-pressed'),
    disabled:
      trigger.hasAttribute('disabled') || trigger.hasAttribute('data-disabled'),
    text: trigger.textContent,
    // Inside a Field: its label names it, by its id
    labelled: fieldLabel
      ? fieldLabel.getAttribute('for') === trigger.id &&
        trigger.id !== '' &&
        (labelledBy?.split(' ').includes(fieldLabel.id) ?? false)
      : null,
    field: ['touched', 'dirty', 'filled', 'focused', 'valid', 'invalid']
      .filter((name) => trigger.hasAttribute(`data-${name}`))
      .join(','),
    ariaInvalid: trigger.getAttribute('aria-invalid'),
  }
}

/**
 * The aligned placement: the positioner's box and whether it's `fixed`,
 * the list's scroll, and how far the selected (or first) row's text sits
 * from the trigger's value text.
 */
function alignmentSample() {
  const positioner = byTestId('positioner')
  if (!positioner || !byTestId('popup')?.hasAttribute('data-open')) return null
  const list = byTestId('list')
  const value = byTestId('value')?.getBoundingClientRect()
  const selected =
    list
      ?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')
      ?.querySelector('[data-testid^="label-"]') ??
    byTestId(`label-${FRUITS[0]}`)
  const text = selected?.getBoundingClientRect()
  return {
    side: positioner.getAttribute('data-side'),
    align: positioner.getAttribute('data-align'),
    fixed: getComputedStyle(positioner).position === 'fixed',
    box: rounded(positioner.getBoundingClientRect()),
    scrollTop: list ? Math.round(list.scrollTop) : null,
    textFromValue:
      value && text
        ? [Math.round(text.left - value.left), Math.round(text.top - value.top)]
        : null,
  }
}

/**
 * The page's backdrop: none, the whole page, or the page with the trigger
 * cut out. A backdrop is a fixed `presentation` element with nothing in
 * it: a positioner (the aligned Select's, a DropdownMenu's around it) is
 * one too, but holds its popup.
 */
function backdropSample(): 'none' | 'full' | 'cutout' | 'other' {
  const backdrops = [
    ...document.querySelectorAll<HTMLElement>('[role="presentation"]'),
  ].filter(
    (element) =>
      element.childElementCount === 0 &&
      getComputedStyle(element).position === 'fixed',
  )
  if (backdrops.length === 0) return 'none'
  if (backdrops.length > 1) return 'other'
  const clipPath = backdrops[0]?.style.clipPath ?? ''
  if (!clipPath) return 'full'
  const rect = byTestId('trigger')?.getBoundingClientRect()
  const points = [...clipPath.matchAll(/(-?[\d.]+)px/g)].map((match) =>
    Number(match[1]),
  )
  return rect &&
    points.length === 10 &&
    Math.abs((points[0] ?? 0) - rect.left) < 0.5 &&
    Math.abs((points[1] ?? 0) - rect.top) < 0.5
    ? 'cutout'
    : 'other'
}

/**
 * The positioner as its popup exits (`data-ending-style`): its side, and
 * whether it holds its fixed box.
 */
function leavingSample() {
  const positioner = byTestId('positioner')
  if (!positioner || !byTestId('popup')?.hasAttribute('data-ending-style')) {
    return null
  }
  return {
    side: positioner.getAttribute('data-side'),
    fixed: getComputedStyle(positioner).position === 'fixed',
    top: Math.round(positioner.getBoundingClientRect().top),
    // Mid-fade: its opacity between the two (the exact value, the frame's)
    fading: (() => {
      const opacity = Number(
        getComputedStyle(byTestId('popup') as Element).opacity,
      )
      return opacity > 0 && opacity < 1
    })(),
  }
}

function sample() {
  // The Select's own rows (a DropdownMenu around it has rows too)
  const list = byTestId('list')
  return {
    popup: popupSample(),
    focus: describeFocus(),
    highlighted:
      list
        ?.querySelector('[role="option"][data-highlighted]')
        ?.getAttribute('data-testid') ?? null,
    selected: [
      ...(list?.querySelectorAll('[role="option"][aria-selected="true"]') ??
        []),
    ].map((row) => row.getAttribute('data-testid')),
    rows: [...(byTestId('list')?.querySelectorAll('[role="option"]') ?? [])]
      .filter((row) => row.getClientRects().length > 0)
      .map((row) => row.getAttribute('data-testid'))
      .slice(0, 4),
    trigger: triggerSample(),
    alignment: alignmentSample(),
    leaving: leavingSample(),
    dialog: byTestId('dialog') ? 'open' : 'closed',
    menu: byTestId('menu') ? 'open' : 'closed',
    scrollLocked: scrollLocked(),
    backdrop: backdropSample(),
    marked: markedElements(),
    hidden: hiddenElements(document, { guards: false }),
    guards: hiddenElements().filter((name) => name === 'guard').length,
    arrows: ['up-arrow', 'down-arrow'].filter(
      (id) => (byTestId(id)?.getClientRects().length ?? 0) > 0,
    ),
    input: byTestId('input') ? 'shown' : 'none',
    submitted: [...submitted],
  }
}

type Sample = ReturnType<typeof sample>
type Step = readonly [string, () => Promise<unknown> | unknown]

/**
 * A change from the old Select, listed in the changeset: a step's fields as
 * the old one had them (`today`) and as they are now (`ours`), or its open
 * changes (`step: 'changes'`).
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

const settle = () =>
  act(async () => {
    for (let index = 0; index < 4; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

async function run(script: Pick<Script, 'scene' | 'steps'>): Promise<Result> {
  changes = []
  submitted = []
  renderSkips.on = false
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

/** Its flips asserted, then put back as the old Select had them. */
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
/** A click on `id`, which must be what the pointer reaches there. */
const click = (id: string, name = `${id} clicked`): Step => [
  name,
  () => userEvent.click(byTestId(id) as Element),
]
/** A click on a disabled trigger (a click waits for it to be enabled). */
const clickDisabled: Step = [
  'pressed, disabled',
  () => userEvent.click(byTestId('trigger') as Element, { force: true }),
]
/**
 * A press where the pointer lands at `id`'s centre: on it, or on what
 * covers it there (a modal's backdrop), as the changes say.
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
      : under.getAttribute('role') === 'presentation'
        ? 'backdrop'
        : (under.getAttribute('data-testid') ?? under.tagName.toLowerCase())
    changes.push(`pressed on the ${on}`)
    const rect = under.getBoundingClientRect()
    await userEvent.click(under, {
      position: { x: x - rect.left, y: y - rect.top },
    })
  },
]
const hover = (id: string, name = `${id} hovered`): Step => [
  name,
  () => userEvent.hover(byTestId(id) as Element),
]
/** The pointer moved to a point on the page with nothing over it. */
const pointAt = (name: string, x: number, y: number): Step => [
  name,
  () => userEvent.hover(byTestId('app') as Element, { position: { x, y } }),
]
const focusOn = (id: string): Step => [
  `${id} focused`,
  () => (byTestId(id) as HTMLElement).focus(),
]
const pause = (name: string, ms: number): Step => [name, () => wait(ms)]
const opened = click('trigger', 'opened')
const OPEN = { box: expect.any(Array) }

// The hover scripts' delays (UI-818). A sample lands after its step and
// `settle()`, however long they take on a slow runner, so each delay outlasts
// what comes before a sample that expects it still running, and runs out
// before a pause that expects it over. The open delay outlasts "trigger
// hovered", about 70 ms after the mouse enters on a fast machine, and runs
// out before "rested", whose 300 ms start once that sample is taken. The
// close delay outlasts the way back to the trigger, about 270 ms after
// leaving on a fast machine, and runs out before "a while", 100 + 400 after
// leaving. Neither can be longer without new step names. A later open also
// leaves a click or Enter after "rested" more of the 500 ms in which it keeps
// a hover's open (Base UI's patient click), about 300 ms on a fast machine.
// At 100 and 300, a slow runner's samples came too late; a far slower one can
// still outrun these.
const HOVER_DELAY = 300
const CLOSE_DELAY = 500

// ---------------------------------------------------------------------------
// Scripts
// ---------------------------------------------------------------------------

const scripts: Script[] = [
  // Open, close
  {
    name: 'a click opens it, modal by default: the page locked, a backdrop with the trigger cut out, the List focused',
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        focus: 'list',
        highlighted: 'item-apple',
        scrollLocked: true,
        backdrop: 'cutout',
        trigger: {
          role: 'combobox',
          expanded: 'true',
          haspopup: 'listbox',
          popupOpen: true,
        },
      })
      expect(today.changes).toEqual(['root: true trigger-press'])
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
    name: 'trap-focus: nothing locked, no backdrop',
    scene: { modal: 'trap-focus' },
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
    name: 'Enter and Space on the focused trigger open it',
    steps: [
      focusOn('trigger'),
      keys('Enter', '{Enter}'),
      keys('Escape', '{Escape}'),
      keys('Space', ' '),
    ],
    premise: (today) => {
      expect(at(today, 'Enter')).toMatchObject({ popup: OPEN, focus: 'list' })
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(at(today, 'Space').popup).toMatchObject(OPEN)
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false escape-key',
        'root: true trigger-press',
      ])
    },
  },
  {
    name: 'a letter and ArrowDown on the focused, closed trigger do nothing (no typeahead, UI-788)',
    steps: [
      focusOn('trigger'),
      keys('b', 'b'),
      keys('ArrowDown', '{ArrowDown}'),
    ],
    premise: (today) => {
      for (const step of ['b', 'ArrowDown']) {
        expect(at(today, step)).toMatchObject({
          popup: 'unmounted',
          focus: 'trigger',
          selected: [],
          trigger: { text: 'Fruit' },
        })
      }
      expect(today.changes).toEqual([])
    },
  },
  {
    name: 'typing in the open list does nothing: a letter leaves the highlight (no typeahead, UI-788)',
    steps: [opened, keys('c', 'c')],
    premise: (today) => {
      expect(at(today, 'opened').highlighted).toBe('item-apple')
      expect(at(today, 'c')).toMatchObject({
        popup: OPEN,
        focus: 'list',
        highlighted: 'item-apple',
        selected: [],
      })
      expect(today.changes).toEqual(['root: true trigger-press'])
    },
  },
  {
    name: 'a press on the open trigger closes it as it goes down, and its click doesn’t reopen it',
    // Not aligned: an aligned popup covers its trigger
    scene: { align: false },
    steps: [opened, click('trigger', 'pressed again')],
    premise: (today) => {
      expect(at(today, 'pressed again')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false trigger-press',
      ])
    },
  },
  {
    name: 'a press outside (on the backdrop) closes it as it goes down',
    steps: [
      opened,
      [
        'pressed outside',
        () => {
          // What's under the outside button: the backdrop over the page
          const box = (byTestId('outside') as Element).getBoundingClientRect()
          const under = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          )
          changes.push(
            `pressed on the ${under === byTestId('outside') ? 'button' : 'backdrop'}`,
          )
          under?.dispatchEvent(new PointerEvent('pointerdown', MOUSE))
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed outside').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'pressed on the backdrop',
        'root: false outside-press',
      ])
    },
  },
  {
    name: 'not modal, a press on an element outside closes it, focus there',
    scene: { modal: false },
    steps: [opened, click('outside')],
    premise: (today) => {
      expect(at(today, 'outside clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'outside',
      })
    },
  },
  {
    name: 'closing on a click outside: a press held there leaves it open, its release closes it',
    scene: { modal: false, closeOnOutsidePress: 'click' },
    steps: [
      opened,
      [
        'pressed outside',
        () =>
          (byTestId('outside') as Element).dispatchEvent(
            new PointerEvent('pointerdown', MOUSE),
          ),
      ],
      [
        'released',
        () => {
          const outside = byTestId('outside') as Element
          outside.dispatchEvent(new PointerEvent('pointerup', MOUSE))
          outside.dispatchEvent(new MouseEvent('click', MOUSE))
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed outside').popup).toMatchObject(OPEN)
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
          rows: [],
          trigger: {
            role: 'combobox',
            expanded: 'false',
            haspopup: 'listbox',
            controls: 'none',
            popupOpen: false,
            pressed: false,
            disabled: false,
            text: 'Fruit',
            labelled: null,
            field: '',
            ariaInvalid: null,
          },
          alignment: null,
          marked: [],
          guards: 0,
        },
        ours: {
          popup: { box: [107, 301, 160, 240] },
          focus: 'list',
          highlighted: 'item-apple',
          rows: ['item-apple', 'item-banana', 'item-cherry', 'item-date'],
          trigger: {
            role: 'combobox',
            expanded: 'true',
            haspopup: 'listbox',
            controls: 'none',
            popupOpen: true,
            pressed: true,
            disabled: false,
            text: 'Fruit',
            labelled: null,
            field: '',
            ariaInvalid: null,
          },
          alignment: {
            side: 'none',
            align: 'start',
            fixed: true,
            box: [107, 301, 160, 240],
            scrollTop: 0,
            textFromValue: [0, -1],
          },
          marked: ['page'],
          guards: 6,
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
    name: 'modal, Tab in the List closes it (focus-out), focus on to the page',
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'after',
      })
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
  },
  {
    name: 'modal, Shift+Tab in the List takes focus to the trigger and leaves it open',
    steps: [opened, keys('Shift+Tab', '{Shift>}{Tab}{/Shift}')],
    premise: (today) => {
      expect(at(today, 'Shift+Tab')).toMatchObject({
        popup: OPEN,
        focus: 'trigger',
      })
    },
  },
  {
    name: 'not modal, Tab in the List closes it (focus-out), focus on to the page',
    scene: { modal: false },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'after',
      })
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
  },

  // Selection
  {
    name: 'a press on a row picks it and closes it; the trigger shows it, focus back on the trigger',
    steps: [opened, click('item-banana')],
    premise: (today) => {
      expect(at(today, 'item-banana clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
        trigger: { text: 'Banana' },
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'value: banana',
        'root: false item-press',
      ])
    },
  },
  {
    name: 'the keyboard: ArrowDown moves the highlight, Enter picks the row',
    steps: [opened, keys('ArrowDown', '{ArrowDown}'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'ArrowDown').highlighted).toBe('item-banana')
      expect(at(today, 'Enter')).toMatchObject({
        popup: 'unmounted',
        trigger: { text: 'Banana' },
      })
    },
  },
  {
    name: 'multiple: presses on rows pick each and leave it open',
    scene: { multiple: true },
    steps: [opened, click('item-banana'), click('item-date')],
    premise: (today) => {
      expect(at(today, 'item-date clicked')).toMatchObject({
        popup: OPEN,
        selected: ['item-banana', 'item-date'],
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'values: banana',
        'values: banana,date',
      ])
    },
  },
  {
    name: 'multiple, then Escape: it closes (escape-key), focus back on the trigger, which shows the values joined',
    scene: { multiple: true },
    steps: [
      opened,
      click('item-banana'),
      click('item-date'),
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
        trigger: { text: 'Banana, Date' },
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'values: banana',
        'values: banana,date',
        'root: false escape-key',
      ])
    },
  },
  {
    name: 'a row whose value is null clears it; the placeholder shows',
    scene: { nullItem: true, defaultValue: 'banana', align: false },
    steps: [opened, click('item-none')],
    premise: (today) => {
      expect(at(today, 'opened').trigger).toMatchObject({ text: 'Banana' })
      expect(at(today, 'item-none clicked')).toMatchObject({
        popup: 'unmounted',
        trigger: { text: 'Fruit' },
      })
    },
  },

  // Aligned with the trigger
  {
    name: 'aligned: the selected row’s text over the trigger’s value, the list scrolled to it, no side',
    scene: { long: true, defaultValue: 'papaya' },
    steps: [opened],
    premise: (today) => {
      const aligned = at(today, 'opened').alignment
      expect(aligned).toMatchObject({ side: 'none', fixed: true })
      // Level with the value's text, the list scrolled to bring it there
      expect(Math.abs(aligned?.textFromValue?.[1] ?? 99)).toBeLessThanOrEqual(1)
      expect(aligned?.scrollTop).toBeGreaterThan(0)
      expect(at(today, 'opened').highlighted).toBe('item-papaya')
    },
  },
  {
    name: 'aligned with no value: the first row’s text over the trigger’s value',
    steps: [opened],
    premise: (today) => {
      const aligned = at(today, 'opened').alignment
      expect(aligned).toMatchObject({ side: 'none', fixed: true, scrollTop: 0 })
      expect(Math.abs(aligned?.textFromValue?.[1] ?? 99)).toBeLessThanOrEqual(1)
    },
  },
  {
    name: 'alignItemWithTrigger={false}: below the trigger, at its start',
    scene: { align: false, defaultValue: 'fig' },
    steps: [opened],
    premise: (today) => {
      const sample = at(today, 'opened')
      expect(sample.alignment).toMatchObject({
        side: 'bottom',
        align: 'start',
      })
      // Its top at the trigger's bottom (300 + 30), its left at its left
      expect(sample.alignment?.box.slice(0, 2)).toEqual([40, 330])
    },
  },
  {
    name: 'opened by a touch: anchored below the trigger, not aligned',
    scene: { defaultValue: 'fig' },
    steps: [
      [
        'touched',
        async () => {
          const trigger = byTestId('trigger') as Element
          const touch = { ...MOUSE, pointerType: 'touch' }
          trigger.dispatchEvent(new PointerEvent('pointerdown', touch))
          trigger.dispatchEvent(new PointerEvent('pointerup', touch))
          trigger.dispatchEvent(new PointerEvent('click', touch))
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'touched').popup).toMatchObject(OPEN)
      expect(at(today, 'touched').alignment).toMatchObject({ side: 'bottom' })
    },
  },
  {
    name: 'with a search Input: anchored below the trigger, not aligned',
    scene: { input: 'shown', defaultValue: 'fig' },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        input: 'shown',
        alignment: { side: 'bottom' },
      })
    },
  },
  {
    name: 'a hidden Input: aligned as it opens; a key that shows it hands it to anchored placement',
    scene: { input: 'hidden', defaultValue: 'fig' },
    steps: [opened, keys('typed', 'a')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        input: 'none',
        alignment: { side: 'none' },
      })
      expect(at(today, 'typed')).toMatchObject({
        input: 'shown',
        alignment: { side: 'bottom' },
      })
    },
  },
  {
    name: 'the trigger by the viewport’s edge: anchored, not aligned',
    scene: { nearEdge: true, defaultValue: 'fig' },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened').alignment?.side).not.toBe('none')
    },
  },
  {
    name: 'aligned, a resize of the window closes it',
    steps: [
      opened,
      ['resized', () => window.dispatchEvent(new UIEvent('resize'))],
    ],
    premise: (today) => {
      expect(at(today, 'opened').alignment?.side).toBe('none')
      expect(at(today, 'resized').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false none',
      ])
    },
  },
  {
    name: 'aligned at the top of its rows, scrolling the list grows the popup before it scrolls',
    scene: { long: true },
    steps: [
      opened,
      [
        'scrolled',
        () => {
          const list = byTestId('list') as HTMLElement
          list.scrollTop = 60
          list.dispatchEvent(new Event('scroll'))
        },
      ],
    ],
    premise: (today) => {
      const before = at(today, 'opened').alignment?.box[3] ?? 0
      const after = at(today, 'scrolled').alignment?.box[3] ?? 0
      expect(after).toBeGreaterThan(before)
    },
  },
  {
    name: 'aligned with scroll arrows: the one toward more rows shows',
    scene: { arrows: true, long: true, defaultValue: 'papaya' },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened').arrows.length).toBeGreaterThan(0)
    },
  },
  {
    name: 'right to left, not aligned, at its logical inline end: left of the trigger',
    scene: { rtl: true, align: false, side: 'inline-end' },
    steps: [opened],
    premise: (today) => {
      const sample = at(today, 'opened')
      expect(sample.alignment?.side).toBe('inline-end')
      // Its right edge at or left of the trigger's left (214)
      const box = sample.alignment?.box ?? []
      expect((box[0] ?? 0) + (box[2] ?? 0)).toBeLessThanOrEqual(214)
    },
  },
  {
    name: 'right to left, aligned: the selected row’s text over the value',
    scene: { rtl: true, long: true, defaultValue: 'papaya' },
    steps: [opened],
    premise: (today) => {
      const aligned = at(today, 'opened').alignment
      expect(aligned).toMatchObject({ side: 'none' })
      expect(Math.abs(aligned?.textFromValue?.[1] ?? 99)).toBeLessThanOrEqual(1)
    },
  },
  {
    name: 'kept mounted, aligned: each open places it 0 tall, its row 14px off the value (today’s edge); closing completes (onOpenChangeComplete), actionsRef.close() closes it',
    scene: { keepMounted: true, defaultValue: 'fig' },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      click('trigger', 'opened again'),
      ['closed by its actions', () => act(() => actions.current?.close())],
    ],
    premise: (today) => {
      // Aligned, but as if its popup had no height: the alignment measures
      // it while the kept-mounted positioner is still hidden
      for (const step of ['opened', 'opened again']) {
        expect(at(today, step).alignment).toMatchObject({
          side: 'none',
          fixed: true,
          box: [expect.any(Number), 315, 160, 0],
          textFromValue: [0, 14],
        })
      }
      expect(at(today, 'Escape').popup).toBe('closed')
      expect(at(today, 'closed by its actions').popup).toBe('closed')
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

  // Hover
  {
    name: 'aligned, with an exit transition: mid-exit the fixed box holds (no side, same top); after it, it unmounts, and opens aligned as before',
    scene: { exit: true, defaultValue: 'fig' },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      pause('exited', 600),
      click('trigger', 'opened again'),
    ],
    premise: (today) => {
      const open = at(today, 'opened').alignment
      expect(open).toMatchObject({ side: 'none', fixed: true })
      const leaving = at(today, 'Escape')
      expect(leaving.popup).toBe('closed')
      expect(leaving.leaving).toEqual({
        side: 'none',
        fixed: true,
        top: open?.box[1],
        fading: true,
      })
      // Its marks go as the close starts, its backdrop's too (it stays,
      // cut out, while the popup exits)
      expect(at(today, 'opened').marked).toEqual(['backdrop', 'page'])
      expect(leaving).toMatchObject({ marked: [], backdrop: 'cutout' })
      expect(at(today, 'exited')).toMatchObject({
        popup: 'unmounted',
        leaving: null,
      })
      expect(at(today, 'opened again').alignment).toEqual(open)
    },
  },
  {
    name: 'hover: a mouse resting on the trigger opens it after its delay, and leaving both closes it',
    scene: { modal: false, align: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      hover('outside', 'left for the page'),
      pause('away', 300),
    ],
    premise: (today) => {
      expect(at(today, 'trigger hovered').popup).toBe('unmounted')
      expect(at(today, 'rested').popup).toMatchObject(OPEN)
      expect(at(today, 'away').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-hover',
        'root: false trigger-hover',
      ])
    },
  },
  {
    name: 'hover: the pointer moving from the trigger onto the popup keeps it open',
    scene: { modal: false, align: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      [
        'toward the popup',
        () =>
          userEvent.hover(byTestId('popup') as Element, {
            // Just below the trigger's bottom edge (330): the popup's top
            position: { x: 140, y: 15 },
          }),
      ],
      pause('on the popup 200 ms', 200),
    ],
    premise: (today) => {
      expect(at(today, 'rested').popup).toMatchObject(OPEN)
      expect(at(today, 'on the popup 200 ms').popup).toMatchObject(OPEN)
      expect(today.changes).toEqual(['root: true trigger-hover'])
    },
  },
  {
    name: 'hover across a gap (sideOffset 20): the pointer crossing it through the safe polygon onto the popup keeps it open; leaving closes it',
    scene: {
      modal: false,
      align: false,
      sideOffset: 20,
      hover: { delay: HOVER_DELAY },
    },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      // Between the trigger's bottom (330) and the popup's top (350)
      pointAt('in the gap', 120, 340),
      pause('in the gap 100 ms', 100),
      hover('popup', 'on the popup'),
      pause('on the popup 200 ms', 200),
      hover('outside', 'away'),
      pause('away 300 ms', 300),
    ],
    premise: (today) => {
      expect(at(today, 'rested').popup).toMatchObject({
        box: [40, 350, 160, expect.any(Number)],
      })
      expect(at(today, 'in the gap 100 ms').popup).toMatchObject(OPEN)
      expect(at(today, 'on the popup 200 ms').popup).toMatchObject(OPEN)
      expect(at(today, 'away 300 ms').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-hover',
        'root: false trigger-hover',
      ])
    },
  },
  {
    name: 'hover with a close delay: leaving starts it, coming back within it keeps it open',
    scene: {
      modal: false,
      align: false,
      hover: { delay: HOVER_DELAY, closeDelay: CLOSE_DELAY },
    },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      hover('outside', 'left'),
      pause('a moment', 100),
      hover('trigger', 'back'),
      pause('a while', 400),
    ],
    premise: (today) => {
      expect(at(today, 'a moment').popup).toMatchObject(OPEN)
      expect(at(today, 'a while').popup).toMatchObject(OPEN)
      expect(today.changes).toEqual(['root: true trigger-hover'])
    },
  },
  {
    name: 'hover, then a click soon after: the trigger’s press closes it (its own press-close)',
    scene: { modal: false, align: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      click('trigger', 'clicked'),
    ],
    premise: (today) => {
      expect(at(today, 'rested').popup).toMatchObject(OPEN)
      expect(at(today, 'clicked').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-hover',
        'root: false trigger-press',
      ])
    },
  },
  {
    name: 'hover-opened: Tab three times from the trigger',
    scene: { modal: false, align: false, hover: { delay: HOVER_DELAY } },
    steps: [
      hover('trigger'),
      pause('rested', 300),
      focusOn('trigger'),
      keys('Tab', '{Tab}'),
      keys('Tab again', '{Tab}'),
      keys('Tab a third time', '{Tab}'),
    ],
    premise: (today) => {
      expect(at(today, 'rested').popup).toMatchObject(OPEN)
      expect(
        ['Tab', 'Tab again', 'Tab a third time'].map(
          (step) => at(today, step).focus,
        ),
      ).toEqual(['guard', 'after', 'outside'])
      expect(at(today, 'Tab a third time').popup).toMatchObject(OPEN)
    },
  },

  // Field and form
  {
    name: 'in a Field: its label names it by its id, and a press on the label opens it (the label clicks its trigger); a press outside (on the backdrop) then touches the Field',
    scene: { field: {} },
    steps: [
      click('label', 'label clicked'),
      pressAt('outside', 'outside clicked'),
    ],
    premise: (today) => {
      expect(at(today, 'label clicked')).toMatchObject({
        popup: OPEN,
        focus: 'list',
        trigger: { labelled: true },
      })
      expect(at(today, 'outside clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(at(today, 'outside clicked').trigger?.field).toContain('touched')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'pressed on the backdrop',
        'root: false outside-press',
      ])
    },
  },
  {
    name: 'in a Field: not touched while its popup has focus; dirty and filled once a row is picked',
    scene: { field: {}, modal: false },
    steps: [opened, click('item-banana')],
    premise: (today) => {
      expect(at(today, 'opened').trigger?.field).not.toContain('touched')
      expect(at(today, 'item-banana clicked').trigger?.field).toContain('dirty')
      expect(at(today, 'item-banana clicked').trigger?.field).toContain(
        'filled',
      )
    },
  },
  {
    name: 'in a Field validating on blur: a press outside (on the backdrop) touches it, and it’s invalid with no value',
    scene: { field: { validationMode: 'onBlur' } },
    steps: [opened, pressAt('outside', 'outside pressed')],
    premise: (today) => {
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'pressed on the backdrop',
        'root: false outside-press',
      ])
      expect(at(today, 'outside pressed')).toMatchObject({
        popup: 'unmounted',
        trigger: { ariaInvalid: 'true' },
      })
      expect(at(today, 'outside pressed').trigger?.field).toContain('touched')
      expect(at(today, 'outside pressed').trigger?.field).toContain('invalid')
    },
  },
  {
    name: 'in a Field validating on blur, Tab in the List: it closes (focus-out), focus on to the page, the Field touched and invalid',
    scene: { field: { validationMode: 'onBlur' } },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'after',
        trigger: { ariaInvalid: 'true' },
      })
      expect(at(today, 'Tab').trigger?.field).toContain('touched')
      expect(at(today, 'Tab').trigger?.field).toContain('invalid')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false focus-out',
      ])
    },
  },
  {
    name: 'in a disabled Field: the trigger disabled, a press opens nothing',
    scene: { field: { disabled: true } },
    steps: [clickDisabled],
    premise: (today) => {
      expect(at(today, 'pressed, disabled')).toMatchObject({
        popup: 'unmounted',
        trigger: { disabled: true },
      })
      expect(today.changes).toEqual([])
    },
  },
  {
    name: 'in a form, required: a submit with no value isn’t sent and focuses the trigger; once picked, it’s sent',
    scene: { form: true, field: { required: true }, modal: false },
    steps: [
      click('submit', 'submitted empty'),
      opened,
      click('item-banana'),
      click('submit', 'submitted'),
    ],
    premise: (today) => {
      expect(at(today, 'submitted empty')).toMatchObject({
        focus: 'trigger',
        submitted: [],
      })
      expect(at(today, 'submitted').submitted).toEqual(['fruit=banana'])
    },
  },
  {
    name: 'in a form: a reset leaves the value picked (it doesn’t put back its default)',
    scene: { form: true, defaultValue: 'apple', modal: false, align: false },
    steps: [opened, click('item-banana'), click('reset', 'reset')],
    premise: (today) => {
      expect(at(today, 'item-banana clicked').trigger).toMatchObject({
        text: 'Banana',
      })
      expect(at(today, 'reset').trigger).toMatchObject({ text: 'Banana' })
    },
  },
  {
    name: 'in a form, multiple: each value is sent',
    scene: { form: true, multiple: true, modal: false },
    steps: [
      opened,
      click('item-banana'),
      click('item-date'),
      keys('Escape', '{Escape}'),
      click('submit', 'submitted'),
    ],
    premise: (today) => {
      expect(at(today, 'submitted').submitted).toEqual([
        'fruit=banana&fruit=date',
      ])
    },
  },

  // The handler contract
  {
    name: 'disabled: the trigger disabled, a press opens nothing',
    scene: { disabled: true },
    steps: [clickDisabled],
    premise: (today) => {
      expect(at(today, 'pressed, disabled')).toMatchObject({
        popup: 'unmounted',
        trigger: { disabled: true },
      })
    },
  },
  {
    name: 'the consumer skipping the Trigger’s handlers: a click and Enter on it open nothing',
    scene: { triggerSkip: true },
    steps: [opened, focusOn('trigger'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'opened').popup).toBe('unmounted')
      expect(at(today, 'Enter').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'trigger pointerdown',
        'trigger click',
        'trigger keydown',
        // The click a button's Enter fires
        'trigger click',
      ])
    },
  },
  {
    name: 'a press that closes it firing no click, then one its render element’s onPointerDown skips: the click opens it',
    scene: { modal: false, renderSkip: true },
    steps: [
      opened,
      [
        'pressed, no click',
        () =>
          (byTestId('trigger') as Element).dispatchEvent(
            new PointerEvent('pointerdown', MOUSE),
          ),
      ],
      [
        'skipping, clicked',
        async () => {
          renderSkips.on = true
          await userEvent.click(byTestId('trigger') as Element)
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'pressed, no click').popup).toBe('unmounted')
      expect(at(today, 'skipping, clicked').popup).toMatchObject(OPEN)
    },
  },

  // Where it is
  {
    name: 'in a Base UI Dialog: Escape closes the select alone',
    scene: { inDialog: true, modal: false },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        dialog: 'open',
        focus: 'trigger',
      })
    },
    // Our portal is at `body`, where Base UI's nested in the Dialog's
    // portal element (the portal nesting, as DropdownMenu's): the Dialog's
    // portal element is marked where its popup was
    flips: [
      {
        step: 'opened',
        today: { marked: ['dialog', 'guard', 'guard', 'page'] },
        ours: { marked: ['div', 'guard', 'guard', 'page'] },
      },
    ],
  },
  {
    name: 'in a Base UI Dialog, Escape the Popup’s onKeyDown skips (preventBaseUIHandler()): both close, the Dialog alone reports escape-key',
    scene: { inDialog: true, modal: false, popupEscapeSkip: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        dialog: 'closed',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'popup: Escape skipped',
        'dialog: false escape-key',
      ])
    },
    // Our portal is at `body`, as above
    flips: [
      {
        step: 'opened',
        today: { marked: ['dialog', 'guard', 'guard', 'page'] },
        ours: { marked: ['div', 'guard', 'guard', 'page'] },
      },
    ],
  },
  {
    name: 'in a DropdownMenu’s popup: a row picked closes the select, the menu stays open',
    scene: { inMenu: true, modal: false, align: false },
    steps: [opened, click('item-banana')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({ popup: OPEN, menu: 'open' })
      expect(at(today, 'item-banana clicked')).toMatchObject({
        popup: 'unmounted',
        menu: 'open',
        trigger: { text: 'Banana' },
      })
    },
    // Our portal nests in the menu's: its positioner is marked in place of
    // its portal, and once the select closes, the open menu keeps the page
    // marked (Base UI's popover took the menu's mark off it as it closed:
    // the `MarkCounts` edge)
    flips: [
      {
        step: 'opened',
        today: { marked: ['div', 'page'] },
        ours: { marked: ['backdrop', 'page'] },
      },
      {
        step: 'item-banana clicked',
        today: { marked: [] },
        ours: { marked: ['page'] },
      },
    ],
  },

  // Search
  {
    name: 'a search Input: typing filters the rows, Enter picks the one left',
    scene: { input: 'shown', long: true },
    steps: [opened, keys('searched', 'kiw'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'opened').focus).toBe('input')
      expect(at(today, 'searched').rows).toEqual(['item-kiwi'])
      expect(at(today, 'Enter')).toMatchObject({
        popup: 'unmounted',
        trigger: { text: 'Kiwi' },
      })
    },
  },
]

describe('today’s Select, pinned before it moves onto our own layer', () => {
  // On our own layer: its portal, its focus guards, its trigger
  it('runs on our own layer: our portal and focus guards, none of Base UI’s popover’s', async () => {
    await resetBrowserPointer()
    const view = render(<Version scene={{}} />)
    await settle()
    await opened[1]()
    await settle()
    expect([
      document.querySelectorAll('[data-base-ui-portal]').length,
      document.querySelectorAll('[data-layer-portal]').length,
      byTestId('trigger')?.hasAttribute('data-base-ui-click-trigger'),
      document.querySelectorAll('[data-base-ui-focus-guard]').length > 0,
      document.querySelectorAll('[data-layer-focus-guard]').length > 0,
    ]).toEqual([0, 1, true, false, true])
    view.unmount()
    view.container.remove()
    await settle()
  })

  for (const script of scripts) {
    it(script.name, async () => {
      const result = await run(script)
      const today = asToday(result, script.flips ?? [])
      script.premise(today)
      expect(transcript(today)).toMatchSnapshot()
    })
  }

  // The change UI-787 makes: a touch outside closes it as it taps (Base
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

  // UI-787: in \`pointerdown\` mode, a click outside no press made (a
  // script's \`click()\`, a key's) closes it, as Base UI's popover's click
  // did: today's Select closed with \`outside-press\` (checked on the tree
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

  // And a key's click on a focused element outside, while it's open from a
  // hover (focus stays on the page)
  it('hover-opened, Enter on a focused button outside closes it, outside-press', async () => {
    const result = await run({
      scene: { modal: false, align: false, hover: { delay: HOVER_DELAY } },
      steps: [
        hover('trigger'),
        pause('rested', 300),
        focusOn('outside'),
        keys('Enter', '{Enter}'),
      ],
    })
    expect(at(result, 'outside focused')).toMatchObject({
      popup: OPEN,
      focus: 'outside',
    })
    expect(at(result, 'Enter').popup).toBe('unmounted')
    expect(result.changes).toEqual([
      'root: true trigger-hover',
      'root: false outside-press',
    ])
  })

  // The change UI-787 makes: with two unrelated selects open, Escape with
  // focus on the page closes the one opened last alone (our layer stack's
  // topmost, page-wide), not both (Base UI's popovers each took the key at
  // the document: checked on the tree before the switch)
  it('two unrelated selects open, focus on the page: Escape closes the one opened last', async () => {
    changes = []
    await resetBrowserPointer()
    const select = (id: string, top: number) => (
      <Select.Root modal={false} defaultOpen onOpenChange={record(id)}>
        <Select.Trigger
          data-testid={`${id}-trigger`}
          style={{ position: 'fixed', top, left: 20, width: 100, height: 30 }}
        >
          <Select.Value placeholder={id} />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup data-testid={`${id}-popup`}>
              <Select.Surface>
                <Select.List>
                  <Select.Item value="apple">Apple</Select.Item>
                </Select.List>
              </Select.Surface>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    )
    const view = render(
      <div data-testid="app">
        {select('first', 20)}
        {select('second', 400)}
        <button type="button" data-testid="page-button">
          page
        </button>
      </div>,
    )
    await settle()
    ;(byTestId('page-button') as HTMLElement).focus()
    const open = () =>
      ['first', 'second'].filter((id) =>
        byTestId(`${id}-popup`)?.hasAttribute('data-open'),
      )
    expect(open()).toEqual(['first', 'second'])
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(open()).toEqual(['first'])
    expect(changes).toEqual(['second: false escape-key'])
    view.unmount()
    view.container.remove()
    await settle()
  })

  // UI-787: a <label> in the popup clicking a control outside closes it
  // (Base UI's "intentional" click: a press released inside, then a click
  // outside), and focus goes to the control, as today's Select on Base
  // UI's popover did (checked on the tree before its switch)
  it('a label in the popup clicking an input outside closes it, outside-press, focus on the input', async () => {
    changes = []
    await resetBrowserPointer()
    const view = render(
      <div>
        <Select.Root onOpenChange={record('root')}>
          <Select.Trigger
            data-testid="label-trigger"
            style={{
              position: 'fixed',
              top: 100,
              left: 20,
              width: 100,
              height: 100,
            }}
          >
            Select
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup data-testid="label-popup">
                <label
                  htmlFor="label-input"
                  data-testid="label"
                  style={{ display: 'block', padding: 8 }}
                >
                  name
                </label>
                <Select.Surface>
                  <Select.List>
                    <Select.Item value="apple">Apple</Select.Item>
                  </Select.List>
                </Select.Surface>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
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
