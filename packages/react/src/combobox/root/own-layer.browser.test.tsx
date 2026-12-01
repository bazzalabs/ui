import { Dialog } from '@base-ui/react/dialog'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import type { ItemDef } from '../../internal/popup-menu/data-first/types.js'
import { useDataList } from '../../internal/popup-menu/index.js'
import {
  hiddenElements,
  markedElements,
  scrollLocked,
} from '../../internal/popup-menu/layer/test-helpers.js'
import { createVanillaQueryLoader } from '../../loaders/vanilla.js'
import { Combobox } from '../index.js'

// ============================================================================
// Combobox on our own popup layer (UI-791), against the Combobox it was on
// Base UI's popover, pinned whole before the switch (UI-777). Each script
// runs on the Combobox: its changes from that one first (`flips`, each
// asserted, then put back as it was), then the facts of the old one it
// asserts (`premise`), then its result whole, one line per step (the
// snapshot). A render that throws is caught (`thrown`), as the old harness
// caught our layer's naive positioner.
//
// THE SNAPSHOT IS THE OLD COMBOBOX'S: on Base UI's popover, recorded through
// UI-777's seam before the switch, and it can't be recorded again. Never
// update it with `-u`: a mismatch is a change of behaviour to fix, or a
// flip to assert apart (`flips`) and list in the changeset.
// `own-layer.snapshot.test.ts` fails if it's rewritten.
// ============================================================================

interface Scene {
  modal?: boolean | 'trap-focus'
  defaultValue?: string
  multiple?: boolean
  closeOnSelect?: boolean
  openOnFocus?: boolean
  disabled?: boolean
  defaultOpen?: boolean
  /** An `InputWrapper` around the input, with an `Icon` and a `Clear`. */
  wrapper?: boolean
  /** The root's `layout="input-embedded"`. */
  embedded?: boolean
  /** The input near the viewport's bottom edge. */
  nearBottom?: boolean
  /** In Base UI's `DirectionProvider`, right to left. */
  rtl?: boolean
  /** The Positioner's side, a logical one. */
  side?: 'inline-end'
  /** The Positioner's `anchor`: the page's `anchor-box` (UI-792's quirk). */
  anchorProp?: boolean
  /** Inside a Base UI `Field`, with its label and validation. */
  field?: { validationMode?: 'onBlur'; required?: boolean; disabled?: boolean }
  /** Inside a `<form>` with a submit and a reset button (`name="fruit"`). */
  form?: boolean
  /** The consumer's handlers on the input skip its own. */
  inputSkip?: boolean
  /** Inside an open, non-modal Base UI Dialog. */
  inDialog?: boolean
  /** Inside an open DropdownMenu's popup. */
  inMenu?: boolean
  /** Its portal kept mounted, with `onOpenChangeComplete` recorded. */
  keepMounted?: boolean
  /** The popup fades out as it closes (a CSS transition on its opacity). */
  exit?: boolean
  /** Nothing tabbable after the input on the page. */
  trailing?: boolean
  /** A `<label>` in the popup for the page's `ext` input. */
  popupLabel?: boolean
  /** A button in the popup, outside its List (`popup-action`). */
  popupButton?: boolean
  /** A second combobox (`second-…`) on the page. */
  second?: boolean
  /** Its Surface data-first, its rows `x` and `y`, and a loader's answer. */
  async?: boolean
}

const FRUITS = [
  'apple',
  'apricot',
  'banana',
  'blueberry',
  'cherry',
  'date',
  'fig',
  'grape',
]
const label = (value: string) => value[0]?.toUpperCase() + value.slice(1)

/** The root's actions (`actionsRef`), for a script to call. */
const actions = React.createRef<Combobox.Root.Actions>()

let changes: string[] = []
/** The form's submissions, as `FormData` entries. */
let submitted: string[] = []
/** What a render threw (our layer's naive positioner), else `null`. */
let thrown: string | null = null

const record =
  (level: string) => (open: boolean, details: { reason: string }) => {
    changes.push(`${level}: ${open} ${details.reason}`)
  }

const skip = (event: React.SyntheticEvent) => {
  ;(
    event as unknown as { preventBaseUIHandler: () => void }
  ).preventBaseUIHandler()
  changes.push(`input ${event.type} skipped`)
}

function item(value: string): ItemDef {
  return {
    kind: 'item',
    value,
    // Combobox.Item's own props alone: the row's others (`closeOnClick`,
    // `forceOrder`…) aren't its, and would reach the DOM
    render: ({ props }) => (
      <Combobox.Item
        value={props.value}
        disabled={props.disabled}
        data-testid={`item-${value}`}
      >
        {value}
      </Combobox.Item>
    ),
  }
}

function DataRows() {
  const list = useDataList()
  return <>{list.nodes.map(list.renderNode)}</>
}

/** The async loader's answers, given by `settle()`. */
const pendingAnswers: Array<() => void> = []

function useAsyncContent(on: boolean | undefined) {
  const [loader] = React.useState(() =>
    createVanillaQueryLoader({
      fetcher: (query: string) =>
        new Promise<ItemDef[]>((resolve) => {
          pendingAnswers.push(() => resolve([item(`found-${query}`)]))
        }),
      debounce: 0,
    }),
  )
  return on ? { content: [item('x'), item('y')], asyncContent: loader } : {}
}

const ROW_STYLE: React.CSSProperties = { height: 30, lineHeight: '30px' }

/** Catches what a render throws: our layer's naive positioner can. */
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

function ComboboxOn(props: { scene: Scene; prefix?: string }) {
  const { scene, prefix = '' } = props
  const id = (name: string) => `${prefix}${name}`
  const anchorRef = React.useRef<HTMLElement | null>(null)
  React.useLayoutEffect(() => {
    anchorRef.current = document.querySelector('[data-testid="anchor-box"]')
  })
  const asyncContent = useAsyncContent(scene.async && !prefix)
  const top = scene.nearBottom ? 860 : 300
  // The second clear of the first's popup (below its input, 160 wide)
  const left = prefix ? 230 : scene.rtl ? 214 : 40
  const box = { position: 'fixed', top, left } as const
  const input = (
    <Combobox.Input
      data-testid={id('input')}
      {...(scene.field ? {} : { 'aria-label': 'Fruit' })}
      style={
        scene.wrapper
          ? { flex: 1, minWidth: 0, height: 30, boxSizing: 'border-box' }
          : { ...box, width: 160, height: 30, boxSizing: 'border-box' }
      }
      {...(scene.inputSkip
        ? { onKeyDown: skip, onClick: skip, onFocus: skip }
        : {})}
    />
  )
  return (
    <Combobox.Root
      modal={scene.modal}
      multiple={scene.multiple}
      closeOnSelect={scene.closeOnSelect}
      openOnFocus={scene.openOnFocus}
      disabled={scene.disabled}
      defaultOpen={scene.defaultOpen}
      {...(scene.embedded ? { layout: 'input-embedded' as const } : {})}
      {...(scene.defaultValue !== undefined
        ? { defaultValue: scene.defaultValue }
        : {})}
      {...(scene.form ? { name: 'fruit' } : {})}
      {...(scene.field?.required ? { required: true } : {})}
      onOpenChange={record(prefix ? 'second' : 'root')}
      onValueChange={(value) => changes.push(`value: ${String(value)}`)}
      onValuesChange={(values) => changes.push(`values: ${values.join(',')}`)}
      onOpenChangeComplete={
        scene.keepMounted
          ? (open) => changes.push(`complete: ${open}`)
          : undefined
      }
      actionsRef={prefix ? undefined : actions}
      items={FRUITS.map((value) => ({ value, label: label(value) }))}
    >
      {scene.wrapper ? (
        <Combobox.InputWrapper
          data-testid={id('wrapper')}
          // Room past the Clear, for a press on the wrapper itself
          style={{
            ...box,
            display: 'flex',
            width: 240,
            height: 30,
            paddingRight: 20,
            boxSizing: 'border-box',
          }}
        >
          {input}
          <Combobox.Icon data-testid={id('icon')} style={{ width: 30 }}>
            ▾
          </Combobox.Icon>
          <Combobox.Clear data-testid={id('clear')} style={{ width: 30 }}>
            ×
          </Combobox.Clear>
        </Combobox.InputWrapper>
      ) : (
        input
      )}
      <Combobox.Portal {...(scene.keepMounted ? { keepMounted: true } : {})}>
        <Combobox.Positioner
          data-testid={id('positioner')}
          {...(scene.side ? { side: scene.side } : {})}
          {...(scene.anchorProp ? { anchor: anchorRef } : {})}
        >
          <Combobox.Popup
            data-testid={id('popup')}
            style={{
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'var(--available-height)',
              width: 160,
            }}
          >
            {scene.popupLabel && (
              <label
                htmlFor="ext"
                data-testid="popup-label"
                style={{ display: 'block', height: 30 }}
              >
                name
              </label>
            )}
            {scene.popupButton && (
              <button
                type="button"
                data-testid={id('popup-action')}
                style={{ height: 30 }}
              >
                action
              </button>
            )}
            <Combobox.Surface
              {...asyncContent}
              style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
            >
              <Combobox.List
                data-testid={id('list')}
                style={{ overflowY: 'auto', minHeight: 0 }}
              >
                {scene.async && !prefix ? (
                  <DataRows />
                ) : (
                  FRUITS.map((value) => (
                    <Combobox.Item
                      key={value}
                      value={value}
                      data-testid={id(`item-${value}`)}
                      style={ROW_STYLE}
                    >
                      {label(value)}
                    </Combobox.Item>
                  ))
                )}
              </Combobox.List>
              <Combobox.Empty data-testid={id('empty')}>
                No fruit
              </Combobox.Empty>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function Version(props: { scene: Scene }) {
  const { scene } = props
  let combobox = <ComboboxOn scene={scene} />
  if (scene.field) {
    combobox = (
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
        {combobox}
      </Field.Root>
    )
  }
  if (scene.form) {
    combobox = (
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
        {combobox}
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
    combobox = (
      <Dialog.Root defaultOpen modal={false} onOpenChange={record('dialog')}>
        <Dialog.Portal>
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
            {combobox}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }
  if (scene.inMenu) {
    combobox = (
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
              {combobox}
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }
  // Nothing tabbable after the input: the page's buttons out of Tab's order
  const tabIndex = scene.trailing ? -1 : undefined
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
      {combobox}
      {scene.second && (
        <ComboboxOn
          scene={{ defaultOpen: scene.defaultOpen }}
          prefix="second-"
        />
      )}
      <button
        type="button"
        data-testid="after"
        tabIndex={tabIndex}
        style={{ position: 'fixed', top: 700, left: 10 }}
      >
        after
      </button>
      <button
        type="button"
        data-testid="outside"
        tabIndex={tabIndex}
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
          tabIndex={tabIndex}
          style={{ position: 'fixed', top: 640, left: 250, width: 100 }}
        />
      )}
      {scene.anchorProp && (
        <div
          data-testid="anchor-box"
          style={{
            position: 'fixed',
            top: 500,
            left: 250,
            width: 100,
            height: 30,
          }}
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

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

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

function inputSample() {
  const input = byTestId('input') as HTMLInputElement | null
  if (!input) return null
  const fieldLabel = byTestId('label')
  const labelledBy = input.getAttribute('aria-labelledby')
  return {
    value: input.value,
    role: input.getAttribute('role'),
    expanded: input.getAttribute('aria-expanded'),
    // The element its `aria-controls` names, by test id
    controls: (() => {
      const id = input.getAttribute('aria-controls')
      if (id === null) return null
      const named = document.getElementById(id)
      return named ? (named.getAttribute('data-testid') ?? 'other') : 'none'
    })(),
    disabled: input.disabled,
    // Inside a Field: its label names it, by its id
    labelled: fieldLabel
      ? fieldLabel.getAttribute('for') === input.id &&
        input.id !== '' &&
        (labelledBy?.split(' ').includes(fieldLabel.id) ?? false)
      : null,
    field: ['touched', 'dirty', 'filled', 'focused', 'valid', 'invalid']
      .filter((name) => input.hasAttribute(`data-${name}`))
      .join(','),
    ariaInvalid: input.getAttribute('aria-invalid'),
  }
}

/**
 * Where the popup is: its positioner's side and alignment, its box, and
 * whether it covers the input (`input-embedded` wraps it).
 */
function placementSample() {
  const positioner = byTestId('positioner')
  const popup = byTestId('popup')
  if (!positioner || !popup?.hasAttribute('data-open')) return null
  const box = popup.getBoundingClientRect()
  const input = byTestId('input')?.getBoundingClientRect()
  return {
    side: positioner.getAttribute('data-side'),
    align: positioner.getAttribute('data-align'),
    embedded: positioner.hasAttribute('data-input-embedded'),
    popupSide: popup.getAttribute('data-side'),
    box: rounded(box),
    coversInput: input
      ? box.top <= input.top &&
        box.bottom >= input.bottom &&
        box.left <= input.left &&
        box.right >= input.right
      : null,
    anchorWidth:
      getComputedStyle(positioner).getPropertyValue('--anchor-width').trim() ||
      null,
    inputWidth:
      getComputedStyle(positioner)
        .getPropertyValue('--combobox-input-width')
        .trim() || null,
  }
}

/**
 * The page's backdrop: none, the whole page (the old Combobox's, which had
 * no trigger to cut out), or other (ours, cut out around its input: its own
 * pins say where). A backdrop is a fixed `presentation` element with nothing
 * in it: a positioner is one too, but holds its popup.
 */
function backdropSample(): 'none' | 'full' | 'other' {
  const backdrops = [
    ...document.querySelectorAll<HTMLElement>('[role="presentation"]'),
  ].filter(
    (element) =>
      element.childElementCount === 0 &&
      getComputedStyle(element).position === 'fixed',
  )
  if (backdrops.length === 0) return 'none'
  if (backdrops.length > 1 || backdrops[0]?.style.clipPath) return 'other'
  return 'full'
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
    // Mid-fade: its opacity between the two (the exact value, the frame's)
    fading: opacity > 0 && opacity < 1,
  }
}

function sample() {
  // The combobox's own rows (a DropdownMenu around it has rows too)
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
    rows: [...(list?.querySelectorAll('[role="option"]') ?? [])]
      .filter((row) => row.getClientRects().length > 0)
      .map((row) => row.getAttribute('data-testid'))
      .slice(0, 4),
    empty: (byTestId('empty')?.getClientRects().length ?? 0) > 0,
    input: inputSample(),
    placement: placementSample(),
    leaving: leavingSample(),
    second: byTestId('second-input') ? popupSample('second-') : null,
    dialog: byTestId('dialog') ? 'open' : 'closed',
    menu: byTestId('menu') ? 'open' : 'closed',
    scrollLocked: scrollLocked(),
    backdrop: backdropSample(),
    marked: markedElements(),
    hidden: hiddenElements(document, { guards: false }),
    guards: hiddenElements().filter((name) => name === 'guard').length,
    submitted: [...submitted],
    thrown,
  }
}

type Sample = ReturnType<typeof sample>
type Step = readonly [string, () => Promise<unknown> | unknown]

/**
 * A change from the old Combobox, listed in the changeset: a step's fields
 * as the old one had them (`today`) and as they are now (`ours`), its open
 * changes (`step: 'changes'`), or its focus guards at every step (`field:
 * 'guards'`: the old one's popover's, four while it was open, are gone).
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

async function run(script: Pick<Script, 'scene' | 'steps'>): Promise<Result> {
  changes = []
  submitted = []
  thrown = null
  // A script before's, never given
  pendingAnswers.length = 0
  await resetBrowserPointer()
  const view = render(<Version scene={script.scene ?? {}} />)
  const samples: [string, Sample][] = []
  try {
    await settle()
    for (const [name, step] of script.steps) {
      // Once a render threw (its tree gone), the steps have nothing to act on
      if (thrown === null) await step()
      await settle()
      samples.push([name, sample()])
    }
  } finally {
    view.unmount()
    view.container.remove()
    await settle()
  }
  return { samples, changes: [...changes] }
}

const at = (result: Result, name: string): Sample => {
  const found = result.samples.find(([step]) => step === name)
  if (!found) throw new Error(`no step ${name}`)
  return found[1]
}

const inputAs = (expanded: 'true' | 'false') => ({
  value: '',
  role: 'combobox',
  expanded,
  controls: 'none',
  disabled: false,
  labelled: null,
  field: '',
  ariaInvalid: null,
})

/** A step's fields with its popup open, focus on `focus`. */
const OPEN = (focus: string, width = 160, height = 240): Partial<Sample> => ({
  popup: 'open',
  focus,
  highlighted: 'item-apple',
  rows: ['item-apple', 'item-apricot', 'item-banana', 'item-blueberry'],
  input: inputAs('true'),
  placement: {
    side: 'bottom',
    align: 'start',
    embedded: false,
    popupSide: 'bottom',
    box: [40, 334, 160, height],
    coversInput: false,
    anchorWidth: `${width}px`,
    inputWidth: `${width}px`,
  },
  marked: ['page'],
})

/** A step's fields with its popup closed, focus on `focus`. */
const CLOSED = (focus: string): Partial<Sample> => ({
  popup: 'unmounted',
  focus,
  highlighted: null,
  rows: [],
  input: inputAs('false'),
  placement: null,
  marked: [],
})

/** Its flips asserted, then put back as the old Combobox had them. */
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
/** A click on a disabled input (a click waits for it to be enabled). */
const clickDisabled: Step = [
  'pressed, disabled',
  () => userEvent.click(byTestId('input') as Element, { force: true }),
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
const focusOn = (id: string): Step => [
  `${id} focused`,
  () => (byTestId(id) as HTMLElement).focus(),
]
const pause = (name: string, ms: number): Step => [name, () => wait(ms)]
const opened = click('input', 'opened')
const typed = (text: string): Step => [
  `typed ${text}`,
  () => userEvent.keyboard(text),
]

// ---------------------------------------------------------------------------
// Scripts
// ---------------------------------------------------------------------------

const scripts: Script[] = [
  // Open, close
  {
    name: 'a click on the input opens it, focus stays on the input, the first row highlighted; not modal by default',
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        focus: 'input',
        highlighted: 'item-apple',
        scrollLocked: false,
        backdrop: 'none',
        marked: ['page'],
        // Its `aria-controls` names no element (UI-646)
        input: { role: 'combobox', expanded: 'true', controls: 'none' },
      })
      expect(today.changes).toEqual(['root: true none'])
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'typing in the closed input opens it, the rows filtered by what it typed',
    steps: [focusOn('input'), typed('ap')],
    premise: (today) => {
      expect(at(today, 'typed ap')).toMatchObject({
        popup: 'open',
        focus: 'input',
        input: { value: 'ap' },
      })
      expect(at(today, 'typed ap').rows).toEqual([
        'item-apple',
        'item-apricot',
        'item-grape',
      ])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'openOnFocus={false}: focusing the input opens nothing; ArrowDown, then Enter, open it',
    scene: { openOnFocus: false },
    steps: [
      focusOn('input'),
      keys('ArrowDown', '{ArrowDown}'),
      keys('Escape', '{Escape}'),
      keys('Enter', '{Enter}'),
    ],
    premise: (today) => {
      expect(at(today, 'input focused')).toMatchObject({
        popup: 'unmounted',
        focus: 'input',
      })
      expect(at(today, 'ArrowDown').popup).toBe('open')
      expect(at(today, 'Escape').popup).toBe('unmounted')
      expect(at(today, 'Enter').popup).toBe('open')
      expect(today.changes).toEqual([
        'root: true none',
        'root: false escape-key',
        'root: true none',
      ])
    },
    flips: [{ field: 'guards', today: [0, 4, 0, 4], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'focusing the input opens it (openOnFocus, by default)',
    steps: [focusOn('input')],
    premise: (today) => {
      expect(at(today, 'input focused')).toMatchObject({
        popup: 'open',
        focus: 'input',
        highlighted: 'item-apple',
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'Escape closes it, focus stays on the input',
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'input',
      })
      expect(today.changes.at(-1)).toBe('root: false escape-key')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'a press on the open input leaves it open (the input is the menu’s own)',
    steps: [opened, click('input', 'pressed again')],
    premise: (today) => {
      expect(at(today, 'pressed again')).toMatchObject({
        popup: 'open',
        focus: 'input',
      })
      expect(
        today.changes.filter((change) => change.startsWith('root: false')),
      ).toEqual([])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'in an InputWrapper: a press on the wrapper beside the input closes it (outside-press), focus lost to the body',
    scene: { wrapper: true },
    steps: [
      opened,
      [
        'wrapper pressed',
        () =>
          userEvent.click(byTestId('wrapper') as Element, {
            // In its padding, past the Clear: the wrapper itself
            position: { x: 230, y: 15 },
          }),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        focus: 'input',
      })
      expect(at(today, 'wrapper pressed')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false outside-press',
      ])
    },
    // A press on the wrapper beside the input keeps focus in it, as Base UI's
    // combobox input group: no outside press, so it stays open
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'wrapper pressed',
        today: CLOSED('body'),
        ours: OPEN('input', 240),
      },
      {
        step: 'changes',
        today: ['root: true none', 'root: false outside-press'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'in an InputWrapper: the Icon toggles it, focus staying on the input',
    scene: { wrapper: true },
    steps: [
      opened,
      click('icon', 'icon pressed'),
      click('icon', 'icon pressed again'),
    ],
    premise: (today) => {
      expect(at(today, 'icon pressed')).toMatchObject({
        popup: 'unmounted',
        focus: 'input',
      })
      expect(at(today, 'icon pressed again')).toMatchObject({
        popup: 'open',
        focus: 'input',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false none',
        'root: true none',
      ])
    },
    flips: [{ field: 'guards', today: [4, 0, 4], ours: [0, 0, 0] }],
  },
  {
    name: 'in an InputWrapper: the Clear empties the value and leaves it open, focus on the input',
    scene: { wrapper: true, defaultValue: 'banana' },
    steps: [opened, click('clear', 'cleared')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        selected: ['item-banana'],
        input: { value: 'Banana' },
      })
      expect(at(today, 'cleared')).toMatchObject({
        popup: 'open',
        focus: 'input',
        selected: [],
        input: { value: '' },
      })
      expect(today.changes).toEqual(['root: true none', 'value: '])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'not modal, a press on an element outside closes it, focus there',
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
    name: 'modal: the page locked, a backdrop over the whole page (no trigger to cut out); a press there closes it',
    scene: { modal: true },
    steps: [opened, pressAt('outside', 'pressed outside')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        scrollLocked: true,
        backdrop: 'full',
        focus: 'input',
      })
      expect(at(today, 'pressed outside').popup).toBe('unmounted')
      expect(today.changes).toContain('pressed on the backdrop')
    },
    // Its backdrop is cut out around its input, as Base UI's combobox's (its
    // own pins, below)
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'opened',
        today: { backdrop: 'full' },
        ours: { backdrop: 'other' },
      },
    ],
  },
  {
    name: 'trap-focus: nothing locked, no backdrop',
    scene: { modal: 'trap-focus' },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        scrollLocked: false,
        backdrop: 'none',
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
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
        today: CLOSED('input'),
        ours: OPEN('input'),
      },
      {
        step: 'changes',
        today: ['root: true none', 'root: false outside-press'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'a click outside no press made (a script’s click()) leaves it open: focus stays on the input, which keeps it',
    steps: [
      opened,
      [
        'clicked outside, no press',
        () => (byTestId('outside') as HTMLElement).click(),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'clicked outside, no press')).toMatchObject({
        popup: 'open',
        focus: 'input',
      })
      expect(today.changes).toEqual(['root: true none'])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'a label in the popup clicking an input outside closes it, focus on that input',
    scene: { popupLabel: true },
    steps: [opened, click('popup-label', 'label clicked')],
    premise: (today) => {
      expect(at(today, 'label clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'ext',
      })
    },
    // A mouse's press outside closes it, its click never (`'sloppy'`, Base UI's
    // combobox's): the label's click doesn't, the input's blur does as focus
    // moves outside
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'changes',
        today: ['root: true none', 'root: false outside-press'],
        ours: ['root: true none', 'root: false focus-out'],
      },
    ],
  },
  {
    name: 'Tab out of the input, a button after it: it closes (focus-out), focus lost to the body (today’s)',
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
      { step: 'Tab', today: CLOSED('body'), ours: CLOSED('after') },
    ],
  },
  {
    name: 'Shift+Tab out of the input: it closes (focus-out), focus on the element before',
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
    name: 'Tab from a trailing input (nothing tabbable after it): it closes (focus-out), focus lost to the body',
    scene: { trailing: true },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'opened').popup).toBe('open')
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    // No focus guards: Tab from a trailing input goes on into its popup, which
    // is the combobox's (its menu tree's), so it stays open
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      { step: 'Tab', today: CLOSED('body'), ours: OPEN('list') },
      {
        step: 'changes',
        today: ['root: true none', 'root: false focus-out'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'modal, Tab out of the input: it closes (focus-out), focus lost to the body',
    scene: { modal: true },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        scrollLocked: true,
      })
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
        scrollLocked: false,
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    // Its backdrop cut out around its input; no focus guards: Tab goes on to
    // the next tabbable
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'opened',
        today: { backdrop: 'full' },
        ours: { backdrop: 'other' },
      },
      { step: 'Tab', today: CLOSED('body'), ours: CLOSED('after') },
    ],
  },
  {
    name: 'trap-focus, Tab out of the input: it closes (focus-out), focus lost to the body (no trap)',
    scene: { modal: 'trap-focus' },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    // No focus guards: Tab goes on to the next tabbable
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      { step: 'Tab', today: CLOSED('body'), ours: CLOSED('after') },
    ],
  },
  {
    name: 'trap-focus, Shift+Tab out of the input: it closes (focus-out), focus on the element before',
    scene: { modal: 'trap-focus' },
    steps: [opened, keys('Shift+Tab', '{Shift>}{Tab}{/Shift}')],
    premise: (today) => {
      expect(at(today, 'Shift+Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'before',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'a button in the popup, Tab from a trailing input: it closes (focus-out), focus lost to the body',
    scene: { trailing: true, popupButton: true },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        focus: 'input',
      })
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    // No focus guards: Tab goes on into its popup, which is the combobox's (its
    // menu tree's), so it stays open
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'Tab',
        today: CLOSED('body'),
        ours: OPEN('popup-action', 160, 270),
      },
      {
        step: 'changes',
        today: ['root: true none', 'root: false focus-out'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'a button in the popup, trap-focus: focus moved to it closes it (focus-out), focus lost to the body; Tab and Shift+Tab then go by the page',
    scene: { modal: 'trap-focus', popupButton: true },
    steps: [
      opened,
      focusOn('popup-action'),
      keys('Tab', '{Tab}'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      // No trap: the input's blur closes it, the button is in no List
      expect(at(today, 'popup-action focused')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(at(today, 'Tab').focus).toBe('before')
      expect(at(today, 'Shift+Tab').focus).toBe('body')
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    // Focus in its popup is the combobox's (its menu tree's, not its List's
    // id): it stays open
    flips: [
      { field: 'guards', today: [4, 0, 0, 0], ours: [0, 0, 0, 0] },
      {
        step: 'popup-action focused',
        today: CLOSED('body'),
        ours: OPEN('popup-action', 160, 270),
      },
      { step: 'Tab', today: CLOSED('before'), ours: OPEN('list', 160, 270) },
      {
        step: 'Shift+Tab',
        today: CLOSED('body'),
        ours: OPEN('popup-action', 160, 270),
      },
      {
        step: 'changes',
        today: ['root: true none', 'root: false focus-out'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'a button in the popup, not modal: focus moved to it closes it (focus-out), focus lost to the body; Tab and Shift+Tab then go by the page',
    scene: { popupButton: true },
    steps: [
      opened,
      focusOn('popup-action'),
      keys('Tab', '{Tab}'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      // No trap: the input's blur closes it, the button is in no List
      expect(at(today, 'popup-action focused')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(at(today, 'Tab').focus).toBe('before')
      expect(at(today, 'Shift+Tab').focus).toBe('body')
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    // Focus in its popup is the combobox's (its menu tree's, not its List's
    // id): it stays open
    flips: [
      { field: 'guards', today: [4, 0, 0, 0], ours: [0, 0, 0, 0] },
      {
        step: 'popup-action focused',
        today: CLOSED('body'),
        ours: OPEN('popup-action', 160, 270),
      },
      { step: 'Tab', today: CLOSED('before'), ours: OPEN('list', 160, 270) },
      {
        step: 'Shift+Tab',
        today: CLOSED('body'),
        ours: OPEN('popup-action', 160, 270),
      },
      {
        step: 'changes',
        today: ['root: true none', 'root: false focus-out'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'a button in the popup, not modal: a press on it closes it (outside-press), focus lost to the body',
    scene: { popupButton: true },
    steps: [opened, click('popup-action', 'popup-action clicked')],
    premise: (today) => {
      // The input's press check finds no List by its id (UI-646): a press
      // in the popup is outside to it
      expect(at(today, 'popup-action clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false outside-press',
      ])
    },
    // A press in its popup is the combobox's (its menu tree's, not its List's
    // id): it stays open
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'popup-action clicked',
        today: CLOSED('body'),
        ours: OPEN('popup-action', 160, 270),
      },
      {
        step: 'changes',
        today: ['root: true none', 'root: false outside-press'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'a button in the popup, trap-focus: a press on it closes it (outside-press), focus lost to the body',
    scene: { modal: 'trap-focus', popupButton: true },
    steps: [opened, click('popup-action', 'popup-action clicked')],
    premise: (today) => {
      // The input's press check finds no List by its id (UI-646): a press
      // in the popup is outside to it
      expect(at(today, 'popup-action clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false outside-press',
      ])
    },
    // A press in its popup is the combobox's (its menu tree's, not its List's
    // id): it stays open
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      {
        step: 'popup-action clicked',
        today: CLOSED('body'),
        ours: OPEN('popup-action', 160, 270),
      },
      {
        step: 'changes',
        today: ['root: true none', 'root: false outside-press'],
        ours: ['root: true none'],
      },
    ],
  },
  {
    name: 'focus moved by a script to an element outside closes it (focus-out)',
    steps: [opened, focusOn('outside')],
    premise: (today) => {
      expect(at(today, 'outside focused')).toMatchObject({
        popup: 'unmounted',
        focus: 'outside',
      })
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },

  // Selection
  {
    name: 'a press on a row picks it and closes it; the input shows it, focus on the input',
    steps: [opened, click('item-banana')],
    premise: (today) => {
      expect(at(today, 'item-banana clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'input',
        input: { value: 'Banana' },
      })
      expect(today.changes).toEqual([
        'root: true none',
        'value: banana',
        'root: false item-press',
      ])
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'the keyboard: ArrowDown moves the highlight, Enter picks the row',
    steps: [opened, keys('ArrowDown', '{ArrowDown}'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'ArrowDown').highlighted).toBe('item-apricot')
      expect(at(today, 'Enter')).toMatchObject({
        popup: 'unmounted',
        focus: 'input',
        input: { value: 'Apricot' },
      })
      // Enter's close reports no reason (the keyboard's, at a root surface)
      expect(today.changes).toEqual([
        'root: true none',
        'value: apricot',
        'root: false none',
      ])
    },
    flips: [{ field: 'guards', today: [4, 4, 0], ours: [0, 0, 0] }],
  },
  {
    name: 'multiple: presses on rows pick each and leave it open; Escape closes it',
    scene: { multiple: true },
    steps: [
      opened,
      click('item-banana'),
      click('item-date'),
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'item-date clicked')).toMatchObject({
        popup: 'open',
        selected: ['item-banana', 'item-date'],
      })
      // Closed, the input shows the values joined
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'input',
        input: { value: 'Banana, Date' },
      })
      expect(today.changes.at(-1)).toBe('root: false escape-key')
    },
    flips: [{ field: 'guards', today: [4, 4, 4, 0], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'closeOnSelect={false}: a picked row leaves it open',
    scene: { closeOnSelect: false },
    steps: [opened, click('item-banana')],
    premise: (today) => {
      // Picked, the row's label not put in the input
      expect(at(today, 'item-banana clicked')).toMatchObject({
        popup: 'open',
        selected: ['item-banana'],
        input: { value: '' },
      })
      expect(today.changes).toEqual(['root: true none', 'value: banana'])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'with a value: the input shows it, and opening shows every row',
    scene: { defaultValue: 'fig' },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        selected: ['item-fig'],
        input: { value: 'Fig' },
      })
      expect(at(today, 'opened').rows).toEqual([
        'item-apple',
        'item-apricot',
        'item-banana',
        'item-blueberry',
      ])
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'typing what no row has shows the Empty part',
    steps: [focusOn('input'), typed('zz')],
    premise: (today) => {
      expect(at(today, 'typed zz')).toMatchObject({ rows: [], empty: true })
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },

  // Placement
  {
    name: 'below the input, at its start, 4px off; its width in --anchor-width',
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened').placement).toMatchObject({
        side: 'bottom',
        align: 'start',
        embedded: false,
        box: [40, 334, 160, expect.any(Number)],
        anchorWidth: '160px',
        inputWidth: '160px',
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'in an InputWrapper: placed against the wrapper',
    scene: { wrapper: true },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened').placement).toMatchObject({
        side: 'bottom',
        box: [40, 334, 160, expect.any(Number)],
        anchorWidth: '240px',
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'its Positioner’s anchor, another element, no wrapper: it anchors to the absent wrapper, so the popup is never placed (UI-792)',
    scene: { anchorProp: true },
    steps: [opened],
    premise: (today) => {
      // At the page's corner, unplaced: neither the input nor the anchor
      expect(at(today, 'opened').placement).toMatchObject({
        box: [0, 0, 160, expect.any(Number)],
        anchorWidth: null,
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'the input near the viewport’s bottom edge: flipped above it',
    scene: { nearBottom: true },
    steps: [opened],
    premise: (today) => {
      // Its bottom 4px above the input's top (860)
      expect(at(today, 'opened').placement).toMatchObject({
        side: 'top',
        box: [40, 616, 160, 240],
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'input-embedded: the popup wraps the input, below',
    scene: { embedded: true },
    steps: [opened],
    premise: (today) => {
      // 8px of padding around the input, its top 8px above it
      expect(at(today, 'opened').placement).toMatchObject({
        side: 'bottom',
        embedded: true,
        popupSide: 'bottom',
        coversInput: true,
        box: [32, 292, 176, expect.any(Number)],
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'input-embedded by the viewport’s bottom edge: flipped, the popup wraps the input from above',
    scene: { embedded: true, nearBottom: true },
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened').placement).toMatchObject({
        side: 'top',
        popupSide: 'top',
        coversInput: true,
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'right to left, at its logical inline end: left of the input',
    scene: { rtl: true, side: 'inline-end' },
    steps: [opened],
    premise: (today) => {
      const placement = at(today, 'opened').placement
      expect(placement?.side).toBe('inline-end')
      // Its right edge at or left of the input's left (214)
      const box = placement?.box ?? []
      expect((box[0] ?? 0) + (box[2] ?? 0)).toBeLessThanOrEqual(214)
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },

  // Field and form
  {
    name: 'in a Field: its label names it by its id; a press on the label focuses the input',
    scene: { field: {} },
    steps: [click('label', 'label clicked')],
    premise: (today) => {
      // Focused, so open (openOnFocus)
      expect(at(today, 'label clicked')).toMatchObject({
        popup: 'open',
        focus: 'input',
        input: { labelled: true, field: 'focused' },
      })
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },
  {
    name: 'in a Field validating on blur: Tab out of the input touches it, and it’s invalid with no value',
    scene: { field: { validationMode: 'onBlur' } },
    steps: [opened, keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'body',
        input: { field: 'touched,invalid', ariaInvalid: 'true' },
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false focus-out',
      ])
    },
    // No focus guards: Tab goes on to the next tabbable
    flips: [
      { field: 'guards', today: [4, 0], ours: [0, 0] },
      { step: 'Tab', today: { focus: 'body' }, ours: { focus: 'after' } },
    ],
  },
  {
    name: 'in a Field: dirty and filled once a row is picked',
    scene: { field: {} },
    steps: [opened, click('item-banana')],
    premise: (today) => {
      expect(at(today, 'item-banana clicked').input?.field).toContain('dirty')
      expect(at(today, 'item-banana clicked').input?.field).toContain('filled')
    },
    flips: [{ field: 'guards', today: [4, 0], ours: [0, 0] }],
  },
  {
    name: 'in a disabled Field: the input disabled, a press opens nothing',
    scene: { field: { disabled: true } },
    steps: [clickDisabled],
    premise: (today) => {
      expect(at(today, 'pressed, disabled')).toMatchObject({
        popup: 'unmounted',
        input: { disabled: true },
      })
      expect(today.changes).toEqual([])
    },
  },
  {
    name: 'in a form, required: a submit with no value isn’t sent; once picked, it’s sent',
    scene: { form: true, field: { required: true } },
    steps: [
      click('submit', 'submitted empty'),
      opened,
      click('item-banana'),
      click('submit', 'submitted'),
    ],
    premise: (today) => {
      // Not sent: the input focused, so open (openOnFocus)
      expect(at(today, 'submitted empty')).toMatchObject({
        popup: 'open',
        focus: 'input',
        submitted: [],
      })
      expect(at(today, 'submitted').submitted).toEqual(['fruit=banana'])
    },
    flips: [{ field: 'guards', today: [4, 4, 0, 0], ours: [0, 0, 0, 0] }],
  },
  {
    name: 'in a form, multiple: each value is sent',
    scene: { form: true, multiple: true },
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
    flips: [{ field: 'guards', today: [4, 4, 4, 0, 0], ours: [0, 0, 0, 0, 0] }],
  },

  // The handler contract
  {
    name: 'disabled: the input disabled, a press opens nothing',
    scene: { disabled: true },
    steps: [clickDisabled],
    premise: (today) => {
      expect(at(today, 'pressed, disabled')).toMatchObject({
        popup: 'unmounted',
        input: { disabled: true },
      })
    },
  },
  {
    name: 'the consumer skipping the input’s handlers: a click and ArrowDown on it open nothing',
    scene: { inputSkip: true },
    steps: [opened, keys('ArrowDown', '{ArrowDown}')],
    premise: (today) => {
      expect(at(today, 'opened').popup).toBe('unmounted')
      expect(at(today, 'ArrowDown').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'input focus skipped',
        'input click skipped',
        'input keydown skipped',
      ])
    },
  },
  {
    name: 'the consumer skipping the input’s Escape: it stays open',
    scene: { inputSkip: true, defaultOpen: true },
    steps: [focusOn('input'), keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'input focused').popup).toBe('open')
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'open',
        focus: 'input',
      })
      expect(today.changes).toEqual([
        'input focus skipped',
        'input keydown skipped',
      ])
    },
    // Its layer hears Escape on its input whatever the input's own handler
    // skipped, as Base UI's own combobox (which closes there too): the old one
    // stayed open only as it refused every close while its input had focus
    flips: [
      { field: 'guards', today: [4, 4], ours: [0, 0] },
      { step: 'Escape', today: OPEN('input'), ours: CLOSED('input') },
      {
        step: 'changes',
        today: ['input focus skipped', 'input keydown skipped'],
        ours: [
          'input focus skipped',
          'input keydown skipped',
          'root: false escape-key',
        ],
      },
    ],
  },

  // Where it is
  {
    name: 'in a Base UI Dialog: Escape closes the combobox, and the Dialog too (today’s)',
    scene: { inDialog: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        dialog: 'open',
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        dialog: 'closed',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false escape-key',
        'dialog: false escape-key',
      ])
    },
    // Escape closes the topmost popup alone: the Dialog stays open, focus back
    // on the input. Our portal is at `body`, where Base UI's nested in the
    // Dialog's portal element: that element is marked where its popup was
    flips: [
      { field: 'guards', today: [8, 0], ours: [4, 4] },
      {
        step: 'opened',
        today: { marked: ['dialog', 'guard', 'guard', 'page'] },
        ours: { marked: ['div', 'guard', 'guard', 'page'] },
      },
      {
        step: 'Escape',
        today: { focus: 'body', input: null, dialog: 'closed', marked: [] },
        ours: {
          focus: 'input',
          input: {
            value: '',
            role: 'combobox',
            expanded: 'false',
            controls: 'none',
            disabled: false,
            labelled: null,
            field: '',
            ariaInvalid: null,
          },
          dialog: 'open',
          marked: ['guard', 'guard', 'page'],
        },
      },
      {
        step: 'changes',
        today: [
          'root: true none',
          'root: false escape-key',
          'dialog: false escape-key',
        ],
        ours: ['root: true none', 'root: false escape-key'],
      },
    ],
  },
  {
    name: 'in a DropdownMenu’s popup: a row picked closes the combobox, the menu stays open',
    scene: { inMenu: true },
    steps: [opened, click('item-banana')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        menu: 'open',
        marked: ['div', 'page'],
      })
      expect(at(today, 'item-banana clicked')).toMatchObject({
        popup: 'unmounted',
        menu: 'open',
        input: { value: 'Banana' },
      })
    },
    // Our portal nests in the menu's: its positioner is marked in place of its
    // portal, and once the combobox closes, the open menu keeps the page marked
    // (Base UI's popover took the menu's mark off it as it closed)
    flips: [
      { field: 'guards', today: [8, 4], ours: [4, 4] },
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
  {
    name: 'two comboboxes: one open, a press on the other’s input closes it and opens the other',
    scene: { second: true },
    steps: [opened, click('second-input', 'second clicked')],
    premise: (today) => {
      expect(at(today, 'second clicked')).toMatchObject({
        popup: 'unmounted',
        second: 'open',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'root: false outside-press',
        'second: true none',
      ])
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
  {
    name: 'two comboboxes open (defaultOpen), focus on the page: Escape closes both',
    scene: { second: true, defaultOpen: true },
    steps: [focusOn('before'), keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'before focused')).toMatchObject({
        popup: 'open',
        second: 'open',
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        second: 'unmounted',
      })
    },
    // Escape closes the topmost popup alone, page-wide: the one opened last
    flips: [
      { field: 'guards', today: [8, 0], ours: [0, 0] },
      { step: 'Escape', today: CLOSED('before'), ours: OPEN('before') },
      {
        step: 'changes',
        today: ['root: false escape-key', 'second: false escape-key'],
        ours: ['second: false escape-key'],
      },
    ],
  },

  // Its lifecycle
  {
    name: 'kept mounted: closing completes (onOpenChangeComplete); actionsRef.close() is refused while the input has focus',
    scene: { keepMounted: true },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      click('input', 'opened again'),
      ['closed by its actions', () => act(() => actions.current?.close())],
    ],
    premise: (today) => {
      expect(at(today, 'Escape').popup).toBe('closed')
      expect(at(today, 'opened again').popup).toBe('open')
      // Its actions' close is refused while the input has focus (the
      // root's own check): it stays open
      expect(at(today, 'closed by its actions')).toMatchObject({
        popup: 'open',
        focus: 'input',
      })
      expect(today.changes).toEqual([
        'root: true none',
        'complete: true',
        'root: false escape-key',
        'complete: false',
        'root: true none',
        'complete: true',
      ])
    },
    // `actionsRef.close()` closes it while its input has focus (UI-793)
    flips: [
      { field: 'guards', today: [4, 0, 4, 4], ours: [0, 0, 0, 0] },
      {
        step: 'closed by its actions',
        today: OPEN('input'),
        ours: { ...CLOSED('input'), popup: 'closed' },
      },
      {
        step: 'changes',
        today: [
          'root: true none',
          'complete: true',
          'root: false escape-key',
          'complete: false',
          'root: true none',
          'complete: true',
        ],
        ours: [
          'root: true none',
          'complete: true',
          'root: false escape-key',
          'complete: false',
          'root: true none',
          'complete: true',
          'root: false imperative-action',
          'complete: false',
        ],
      },
    ],
  },
  {
    name: 'modal, with an exit transition: mid-exit it fades, its marks gone; after it, it unmounts',
    scene: { modal: true, exit: true },
    steps: [opened, keys('Escape', '{Escape}'), pause('exited', 600)],
    premise: (today) => {
      expect(at(today, 'opened').marked).toEqual(['backdrop', 'page'])
      // Mid-exit: its backdrop still there, nothing marked
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'closed',
        backdrop: 'full',
        marked: [],
        leaving: { side: 'bottom', top: 334, fading: true },
      })
      expect(at(today, 'exited')).toMatchObject({
        popup: 'unmounted',
        backdrop: 'none',
      })
    },
    // Its backdrop cut out around its input
    flips: [
      { field: 'guards', today: [4, 2, 0], ours: [0, 0, 0] },
      {
        step: 'opened',
        today: { backdrop: 'full' },
        ours: { backdrop: 'other' },
      },
      {
        step: 'Escape',
        today: { backdrop: 'full' },
        ours: { backdrop: 'other' },
      },
    ],
  },
  {
    name: 'defaultOpen: open as it mounts, focus left where it was',
    scene: { defaultOpen: true },
    steps: [pause('mounted', 50)],
    premise: (today) => {
      expect(at(today, 'mounted')).toMatchObject({
        popup: 'open',
        focus: 'body',
      })
      expect(today.changes).toEqual([])
    },
    flips: [{ field: 'guards', today: [4], ours: [0] }],
  },

  // Async content
  {
    name: 'async content: a search’s answer comes in, and shows',
    scene: { async: true },
    steps: [opened, typed('q')],
    premise: (today) => {
      // The answer to its empty search, then to the one it typed
      expect(at(today, 'opened')).toMatchObject({
        popup: 'open',
        rows: ['item-found-'],
      })
      expect(at(today, 'typed q')).toMatchObject({
        rows: ['item-found-q'],
        highlighted: 'item-found-q',
      })
    },
    flips: [{ field: 'guards', today: [4, 4], ours: [0, 0] }],
  },
]

describe('today’s Combobox, pinned before it moves onto our own layer', () => {
  // On our own layer: its portal, none of Base UI's
  it('runs on our own layer: our portal, none of Base UI’s popover’s', async () => {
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

  // UI-791: our layer's touch outside closes it as it taps, not as it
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
      'root: true none',
      'root: false outside-press',
    ])
  })

  // UI-791: a modal combobox's backdrop is cut out around its InputWrapper,
  // else its input, as Base UI's combobox cuts out its input group: the
  // Icon and the Clear take presses, and beside them is the backdrop
  for (const wrapper of [true, false]) {
    it(`modal${wrapper ? ', in an InputWrapper' : ''}: its backdrop cut out around ${wrapper ? 'the wrapper, its Icon and Clear' : 'the input'}`, async () => {
      await resetBrowserPointer()
      const view = render(
        <Version scene={{ modal: true, wrapper, defaultValue: 'apple' }} />,
      )
      await settle()
      await opened[1]()
      await settle()
      expect(backdropSample()).toBe('other')
      // What a press at the middle of `id` reaches, or `dx` past its right
      const reaches = (id: string, dx = 0) => {
        const rect = (byTestId(id) as Element).getBoundingClientRect()
        const at = document.elementFromPoint(
          dx ? rect.right + dx : rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        ) as HTMLElement | null
        return at?.getAttribute('role') === 'presentation' &&
          at.childElementCount === 0
          ? 'backdrop'
          : (at?.closest('[data-testid]')?.getAttribute('data-testid') ?? null)
      }
      expect(
        wrapper
          ? [
              reaches('input'),
              reaches('icon'),
              reaches('clear'),
              reaches('wrapper', 10),
            ]
          : [reaches('input'), reaches('input', 10)],
      ).toEqual(
        wrapper
          ? ['input', 'icon', 'clear', 'backdrop']
          : ['input', 'backdrop'],
      )
      view.unmount()
      view.container.remove()
      await settle()
    })
  }

  for (const script of scripts) {
    it(script.name, async () => {
      const result = await run(script)
      const today = asToday(result, script.flips ?? [])
      script.premise(today)
      expect(transcript(today)).toMatchSnapshot()
    })
  }
})
