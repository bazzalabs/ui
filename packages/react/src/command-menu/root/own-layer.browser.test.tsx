import { Dialog } from '@base-ui/react/dialog'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import type { ItemDef } from '../../internal/popup-menu/data-first/types.js'
import {
  hiddenElements,
  markedElements,
  scrollLocked,
  tap,
} from '../../internal/popup-menu/layer/test-helpers.js'
import { createVanillaQueryLoader } from '../../loaders/vanilla.js'
import { CommandMenu, useDataList } from '../index.js'

// ============================================================================
// CommandMenu on our own dialog layer (UI-801, `LAYER_DIALOG`), against
// the CommandMenu it was on Base UI's dialog, pinned whole before the
// switch (UI-800). Each script runs on the CommandMenu: its changes from
// that one first (`flips`, each asserted, then put back as it was), then
// the facts of the old one it asserts (`premise`), then its result whole,
// one line per step (the snapshot). A render that throws is caught
// (`thrown`).
//
// THE SNAPSHOT IS THE OLD COMMANDMENU'S: on Base UI's dialog, recorded
// through UI-800's seam before the switch, and it can't be recorded again.
// Never update it with `-u`: a mismatch is a change of behaviour to fix, or
// a flip to assert apart (`flips`) and list in the changeset.
// `own-layer.snapshot.test.ts` fails if it's rewritten. Its `describe` and
// script names are the snapshot's keys: keep them.
// ============================================================================

interface Scene {
  /** The Root's `modal`; left out, its default (`true`). */
  modal?: boolean | 'trap-focus'
  /** A `CommandMenu.Backdrop` in the portal. */
  backdrop?: boolean
  /** The backdrop's consumer `onPointerDown` skips its own handler. */
  backdropSkipped?: boolean
  /** The Root's `hotkey`: `mod+k`. */
  hotkey?: boolean
  /** The Root's `open`, following its `onOpenChange`. */
  controlled?: boolean
  defaultOpen?: boolean
  disabled?: boolean
  /** Its portal kept mounted, with `onOpenChangeComplete` recorded. */
  keepMounted?: boolean
  /** The popup fades out as it closes (a CSS transition on its opacity). */
  exit?: boolean
  /** A button in the popup, after its List. */
  popupButton?: boolean
  /** A `<label>` in the popup for the page's `ext` input. */
  popupLabel?: boolean
  /** A subpage (`more`), opened by a row. */
  subpage?: boolean
  /** Its rows from data (`content`), or from a loader (`asyncContent`). */
  data?: 'static' | 'async'
  /** A CommandMenu (`inner-…`) in its popup, with a trigger of its own. */
  nested?: boolean
  /** Inside an open Base UI Dialog, its trigger there. */
  inDialog?: boolean
  /** A second, unrelated CommandMenu (`second-…`), non-modal. */
  second?: boolean
}

const FRUIT = ['Apple', 'Banana', 'Cherry']
const MORE = ['Date', 'Elder']

let changes: string[] = []
/** The keys that reached the document (its `keydown`, bubbling). */
let reached: string[] = []
let thrown: string | null = null

const record = (name: string) => (open: boolean, details: { reason: string }) =>
  changes.push(`${name}: ${open} ${details.reason}`)

const ROW_STYLE: React.CSSProperties = { height: 30, lineHeight: '30px' }

/** A row of data: picked, it's recorded. */
function fruit(prefix: string, name: string): ItemDef {
  return {
    kind: 'item',
    value: name,
    onSelect: () => changes.push(`${prefix}picked: ${name}`),
    render: ({ props }) => (
      <CommandMenu.Item
        {...props}
        data-testid={`${prefix}${name}`}
        style={ROW_STYLE}
      >
        {name}
      </CommandMenu.Item>
    ),
  }
}

function DataRows() {
  const { nodes, renderNode } = useDataList()
  return <>{nodes.map(renderNode)}</>
}

/** The async loader's answers, given by `settle()`. */
const pendingAnswers: Array<() => void> = []

function useAsyncContent(on: boolean) {
  const [loader] = React.useState(() =>
    createVanillaQueryLoader({
      fetcher: (query: string) =>
        new Promise<ItemDef[]>((resolve) => {
          pendingAnswers.push(() => resolve([fruit('', `Found-${query}`)]))
        }),
      debounce: 0,
      minQueryLength: 0,
    }),
  )
  return on ? { asyncContent: loader } : {}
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

/** The rows of its root page: JSX, data, or a loader's. */
function RootPage(props: { scene: Scene; prefix: string }) {
  const { scene, prefix } = props
  const id = (name: string) => `${prefix}${name}`
  const main = !prefix
  const asyncContent = useAsyncContent(main && scene.data === 'async')
  const dataFirst = main && scene.data !== undefined
  const content = dataFirst
    ? (scene.data === 'async' ? [] : FRUIT).map((name) => fruit('', name))
    : undefined
  return (
    <CommandMenu.Surface {...(content ? { content } : {})} {...asyncContent}>
      <CommandMenu.Input
        data-testid={id('input')}
        aria-label="Search"
        style={{ height: 30, boxSizing: 'border-box', width: '100%' }}
      />
      <CommandMenu.List data-testid={id('list')}>
        {dataFirst ? (
          <DataRows />
        ) : (
          FRUIT.map((name) => (
            <CommandMenu.Item
              key={name}
              value={name}
              data-testid={id(name)}
              onSelect={() => changes.push(`${prefix}picked: ${name}`)}
              style={ROW_STYLE}
            >
              {name}
            </CommandMenu.Item>
          ))
        )}
        {main && scene.subpage && (
          <CommandMenu.SubpageTrigger
            targetPageId="more"
            value="More"
            data-testid="more"
            style={ROW_STYLE}
          >
            More
          </CommandMenu.SubpageTrigger>
        )}
        <CommandMenu.Empty data-testid={id('empty')}>Nothing</CommandMenu.Empty>
      </CommandMenu.List>
    </CommandMenu.Surface>
  )
}

function MenuOn(props: {
  scene: Scene
  prefix?: string
  /** Where its popup sits. */
  top?: number
  /** Where its trigger sits. */
  triggerTop?: number
}) {
  const { scene, prefix = '', top = 120, triggerTop = 50 } = props
  const id = (name: string) => `${prefix}${name}`
  const main = !prefix
  const [open, setOpen] = React.useState(false)
  const name = prefix ? prefix.slice(0, -1) : 'root'
  return (
    <CommandMenu.Root
      {...(main && scene.modal !== undefined ? { modal: scene.modal } : {})}
      {...(prefix === 'second-' ? { modal: false } : {})}
      {...(main && scene.hotkey ? { hotkey: 'mod+k' } : {})}
      {...(main && scene.disabled ? { disabled: true } : {})}
      {...(scene.defaultOpen && prefix !== 'inner-'
        ? { defaultOpen: true }
        : {})}
      {...(main && scene.controlled
        ? {
            open,
            onOpenChange: (
              next: boolean,
              details: CommandMenu.Root.ChangeEventDetails,
            ) => {
              record(name)(next, details)
              setOpen(next)
            },
          }
        : { onOpenChange: record(name) })}
      {...(main && (scene.keepMounted || scene.exit)
        ? {
            onOpenChangeComplete: (done: boolean) =>
              changes.push(`complete: ${done}`),
          }
        : {})}
    >
      <CommandMenu.Trigger
        data-testid={id('trigger')}
        style={{
          position: 'fixed',
          top: triggerTop,
          left: 10,
          width: 120,
          height: 30,
        }}
      >
        Commands
      </CommandMenu.Trigger>
      <CommandMenu.Portal
        {...(main && scene.keepMounted ? { keepMounted: true } : {})}
      >
        {main && scene.backdrop && (
          <CommandMenu.Backdrop
            data-testid="backdrop"
            style={{ position: 'fixed', inset: 0 }}
            {...(scene.backdropSkipped
              ? {
                  onPointerDown: (event: {
                    preventBaseUIHandler: () => void
                  }) => event.preventBaseUIHandler(),
                }
              : {})}
          />
        )}
        <CommandMenu.Popup
          data-testid={id('popup')}
          style={{ position: 'fixed', top, left: 150, width: 240 }}
        >
          <RootPage scene={scene} prefix={prefix} />
          {main && scene.subpage && (
            <CommandMenu.Subpage pageId="more">
              <CommandMenu.Surface>
                <CommandMenu.Input
                  data-testid="more-input"
                  aria-label="Search more"
                  style={{ height: 30, boxSizing: 'border-box', width: '100%' }}
                />
                <CommandMenu.List data-testid="more-list">
                  {MORE.map((row) => (
                    <CommandMenu.Item
                      key={row}
                      value={row}
                      data-testid={row}
                      style={ROW_STYLE}
                    >
                      {row}
                    </CommandMenu.Item>
                  ))}
                </CommandMenu.List>
              </CommandMenu.Surface>
            </CommandMenu.Subpage>
          )}
          {main && scene.popupButton && (
            <button
              type="button"
              data-testid="popup-button"
              style={{ height: 30 }}
            >
              popup button
            </button>
          )}
          {main && scene.popupLabel && (
            <label
              htmlFor="ext"
              data-testid="popup-label"
              style={{ display: 'block', height: 30 }}
            >
              name
            </label>
          )}
          {main && scene.nested && (
            <MenuOn scene={scene} prefix="inner-" top={450} triggerTop={370} />
          )}
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

function Page(props: { scene: Scene }) {
  const { scene } = props
  React.useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      reached.push(event.key)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])
  let menu = <MenuOn scene={scene} />
  if (scene.inDialog) {
    menu = (
      <Dialog.Root defaultOpen onOpenChange={record('dialog')}>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="dialog"
            style={{
              position: 'fixed',
              top: 40,
              left: 5,
              width: 135,
              height: 60,
            }}
          >
            {menu}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }
  return (
    <Boundary>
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
        {scene.second && (
          <MenuOn
            scene={{ defaultOpen: scene.defaultOpen }}
            prefix="second-"
            top={600}
            triggerTop={560}
          />
        )}
        <div
          data-testid="spot"
          style={{
            position: 'fixed',
            top: 410,
            left: 10,
            width: 40,
            height: 20,
          }}
        />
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
          onClick={() => changes.push('outside: click')}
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
            style={{ position: 'fixed', top: 820, left: 250, width: 100 }}
          />
        )}
      </div>
    </Boundary>
  )
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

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

/** What the pointer lands on at the page's spot (`spot`'s centre). */
function covering(): string {
  const under = document.elementFromPoint(30, 420)
  if (!under) return 'none'
  const id = under.getAttribute('data-testid')
  if (id) return id
  if (
    under.getAttribute('role') === 'presentation' &&
    getComputedStyle(under).position === 'fixed'
  ) {
    return 'cover'
  }
  return under.tagName.toLowerCase()
}

function popupSample(prefix = '') {
  const popup = byTestId(`${prefix}popup`)
  if (!popup) return 'unmounted'
  if (!popup.hasAttribute('data-open')) {
    return popup.hidden ? 'closed, hidden' : 'closed'
  }
  return 'open'
}

/** The popup's own attributes, while it's on the page. */
function popupAttributes() {
  const popup = byTestId('popup')
  if (!popup) return null
  const attribute = (name: string) => popup.getAttribute(name)
  return {
    role: attribute('role'),
    modal: attribute('aria-modal'),
    labelled: attribute('aria-labelledby') !== null,
    nested: popup.hasAttribute('data-nested'),
    nestedOpen: popup.hasAttribute('data-nested-dialog-open'),
    nestedDialogs: popup.style.getPropertyValue('--nested-dialogs') || null,
    subpage: popup.hasAttribute('data-has-open-subpage'),
    ending: popup.hasAttribute('data-ending-style'),
    tabIndex: attribute('tabindex'),
  }
}

function triggerSample(prefix = '') {
  const trigger = byTestId(`${prefix}trigger`)
  if (!trigger) return null
  const controls = trigger.getAttribute('aria-controls')
  return {
    expanded: trigger.getAttribute('aria-expanded'),
    haspopup: trigger.getAttribute('aria-haspopup'),
    popupOpen: trigger.hasAttribute('data-popup-open'),
    disabled: trigger.hasAttribute('disabled'),
    controls:
      controls === null
        ? null
        : byTestId(`${prefix}popup`)?.id === controls
          ? 'popup'
          : 'other',
  }
}

/** The popup as it exits (`data-ending-style`). */
function leavingSample() {
  const popup = byTestId('popup')
  if (!popup?.hasAttribute('data-ending-style')) return null
  const opacity = Number(getComputedStyle(popup).opacity)
  return { fading: opacity > 0 && opacity < 1 }
}

/** The outer Base UI Dialog, and what it says of the dialogs in it. */
function dialogSample() {
  const dialog = byTestId('dialog')
  if (!dialog) return null
  return {
    open: dialog.hasAttribute('data-open'),
    nestedOpen: dialog.hasAttribute('data-nested-dialog-open'),
    nestedDialogs: dialog.style.getPropertyValue('--nested-dialogs') || null,
  }
}

function sample() {
  // The menu's own rows (a menu nested in it has rows too)
  const lists = ['list', 'more-list']
    .map((id) => byTestId(id))
    .filter((list): list is HTMLElement => list !== null)
  const rows = lists.flatMap((list) =>
    [...list.querySelectorAll('[role="option"], [role="menuitem"]')].filter(
      (row) =>
        row.closest('[data-testid="list"], [data-testid="more-list"]') ===
          list && row.getClientRects().length > 0,
    ),
  )
  const input = byTestId('input') as HTMLInputElement | null
  const sampled = {
    popup: popupSample(),
    focus: describeFocus(),
    highlighted:
      rows
        .find((row) => row.hasAttribute('data-highlighted'))
        ?.getAttribute('data-testid') ?? null,
    rows: rows.map((row) => row.getAttribute('data-testid')),
    empty: (byTestId('empty')?.getClientRects().length ?? 0) > 0,
    search: input?.value ?? null,
    attributes: popupAttributes(),
    trigger: triggerSample(),
    // Each region's text without the marker a live region carries for a
    // while (`LIVE_REGION_MARKER`, a word joiner, cleared on a timer)
    status: [...document.querySelectorAll('[role="status"]')]
      .map((region) => (region.textContent ?? '').replaceAll('\u2060', ''))
      .filter(Boolean),
    leaving: leavingSample(),
    covering: covering(),
    inner: byTestId('inner-trigger') ? popupSample('inner-') : null,
    second: byTestId('second-trigger') ? popupSample('second-') : null,
    dialog: dialogSample(),
    reached: [...reached],
    scrollLocked: scrollLocked(),
    marked: markedElements(),
    hidden: hiddenElements(document, { guards: false }),
    guards: hiddenElements().filter((name) => name === 'guard').length,
    thrown,
  }
  reached = []
  return sampled
}

type Sample = ReturnType<typeof sample>
type Step = readonly [string, () => Promise<unknown> | unknown]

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
  reached = []
  thrown = null
  // A script before's, never given
  pendingAnswers.length = 0
  await resetBrowserPointer()
  const view = render(<Page scene={script.scene ?? {}} />)
  const samples: [string, Sample][] = []
  let changed: string[] = []
  try {
    await settle()
    reached = []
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

type Flip =
  | {
      /** Its changes, as the old CommandMenu had them and as they are. */
      readonly today: readonly string[]
      readonly ours: readonly string[]
    }
  | {
      readonly step: string
      readonly today: Partial<Sample>
      readonly ours: Partial<Sample>
    }

/** Its flips asserted, then put back as the old CommandMenu had them. */
function asToday(result: Result, flips: readonly Flip[]): Result {
  let changes = result.changes
  const samples = result.samples.map(
    ([name, sample]) => [name, { ...sample }] as [string, Sample],
  )
  for (const flip of flips) {
    if (!('step' in flip)) {
      expect(changes, 'changes').toEqual(flip.ours)
      changes = flip.today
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
const pressAt = (
  id: string,
  name: string,
  options: { button?: 'right' } = {},
): Step => [
  name,
  async () => {
    const box = (byTestId(id) as Element).getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const under = document.elementFromPoint(x, y) as HTMLElement
    const on = byTestId(id)?.contains(under)
      ? id
      : (under.getAttribute('data-testid') ??
        (under.getAttribute('role') === 'presentation'
          ? 'cover'
          : under.tagName.toLowerCase()))
    changes.push(`pressed on the ${on}`)
    const rect = under.getBoundingClientRect()
    await userEvent.click(under, {
      position: { x: x - rect.left, y: y - rect.top },
      ...(options.button ? { button: options.button } : {}),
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
/** A click on the trigger opens it. */
const opened: Step = [
  'opened',
  () => userEvent.click(byTestId('trigger') as Element),
]
const HOTKEY = '{Control>}k{/Control}'

// ---------------------------------------------------------------------------
// Scripts
// ---------------------------------------------------------------------------

const OPEN = 'open'

const scripts: Script[] = [
  // Opening and closing
  {
    name: 'a click on the trigger opens it (trigger-press), focus in its input, the first row highlighted, the page hidden and its scroll locked',
    steps: [opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        focus: 'input',
        rows: FRUIT,
        highlighted: 'Apple',
        trigger: { expanded: 'true', popupOpen: true, controls: 'popup' },
        // Base UI's dialog popup says nothing of its modality
        attributes: { role: 'dialog', modal: null },
        scrollLocked: true,
        covering: 'cover',
      })
      expect(at(today, 'opened').hidden).toContain('page')
      expect(today.changes).toEqual(['root: true trigger-press'])
    },
  },
  {
    name: 'Enter on the focused trigger opens it, focus in its input',
    steps: [focusOn('trigger'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'Enter')).toMatchObject({ popup: OPEN, focus: 'input' })
      expect(today.changes).toEqual(['root: true trigger-press'])
    },
  },
  {
    name: 'Space on the focused trigger opens it',
    steps: [focusOn('trigger'), keys('Space', ' ')],
    premise: (today) => {
      expect(at(today, 'Space')).toMatchObject({ popup: OPEN, focus: 'input' })
    },
  },
  {
    name: 'the hotkey opens it from the page (imperative-action) and, from its input, closes it, focus back where it was',
    scene: { hotkey: true },
    steps: [
      focusOn('before'),
      keys('hotkey', HOTKEY),
      keys('hotkey again', HOTKEY),
    ],
    premise: (today) => {
      expect(at(today, 'hotkey')).toMatchObject({ popup: OPEN, focus: 'input' })
      expect(at(today, 'hotkey again')).toMatchObject({
        popup: 'unmounted',
        focus: 'before',
      })
      expect(today.changes).toEqual([
        'root: true imperative-action',
        'root: false imperative-action',
      ])
    },
  },
  {
    name: 'Escape closes it (escape-key), focus back on the trigger',
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
        trigger: { expanded: 'false', popupOpen: false },
        scrollLocked: false,
        hidden: [],
      })
      expect(today.changes.at(-1)).toBe('root: false escape-key')
    },
  },
  {
    name: 'Escape with a search typed closes it all the same; opened again, the search is gone',
    steps: [opened, typed('ap'), keys('Escape', '{Escape}'), opened],
    premise: (today) => {
      expect(at(today, 'typed ap')).toMatchObject({ search: 'ap' })
      expect(at(today, 'Escape').popup).toBe('unmounted')
      expect(at(today, 'opened')).toMatchObject({
        search: '',
        rows: FRUIT,
        highlighted: 'Apple',
      })
    },
  },
  {
    name: 'controlled: the trigger asks onOpenChange, which opens it; Escape asks and closes it',
    scene: { controlled: true },
    steps: [opened, keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'opened').popup).toBe(OPEN)
      expect(at(today, 'Escape').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false escape-key',
      ])
    },
  },
  {
    name: 'disabled: its trigger is disabled and the hotkey does nothing',
    scene: { disabled: true, hotkey: true },
    steps: [
      [
        'trigger clicked',
        () => userEvent.click(byTestId('trigger') as Element, { force: true }),
      ],
      focusOn('before'),
      keys('hotkey', HOTKEY),
    ],
    premise: (today) => {
      expect(at(today, 'trigger clicked')).toMatchObject({
        popup: 'unmounted',
        trigger: { disabled: true },
      })
      expect(at(today, 'hotkey').popup).toBe('unmounted')
      expect(today.changes).toEqual([])
    },
  },
  {
    name: 'defaultOpen: open from the start, focus in its input',
    scene: { defaultOpen: true },
    steps: [pause('mounted', 50)],
    premise: (today) => {
      expect(at(today, 'mounted')).toMatchObject({
        popup: OPEN,
        focus: 'input',
        highlighted: 'Apple',
      })
      expect(today.changes).toEqual([])
    },
  },
  {
    name: 'not modal: a click on the trigger again closes it (trigger-press)',
    scene: { modal: false },
    steps: [opened, click('trigger', 'trigger clicked again')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        scrollLocked: false,
        hidden: [],
        covering: 'spot',
      })
      expect(at(today, 'trigger clicked again').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false trigger-press',
      ])
    },
  },

  // Modality and presses outside
  {
    name: 'modal: a press on the page lands on the cover and closes it (outside-press), focus back on the trigger',
    steps: [opened, pressAt('spot', 'pressed outside')],
    premise: (today) => {
      expect(at(today, 'pressed outside')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'pressed on the cover',
        'root: false outside-press',
      ])
    },
  },
  {
    name: 'modal: a press on the cover over a button closes it; the button isn’t clicked',
    steps: [opened, pressAt('outside', 'pressed over the button')],
    premise: (today) => {
      expect(at(today, 'pressed over the button')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'pressed on the cover',
        'root: false outside-press',
      ])
    },
  },
  {
    name: 'modal: a right press on the cover closes it too',
    steps: [
      opened,
      pressAt('spot', 'right-pressed outside', { button: 'right' }),
    ],
    premise: (today) => {
      expect(at(today, 'right-pressed outside').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'modal: a touch on the cover closes it as it touches down',
    steps: [
      opened,
      [
        'touched down outside',
        () => {
          const cover = document.elementFromPoint(30, 420) as Element
          changes.push(`touched the ${cover.getAttribute('role') ?? 'page'}`)
          cover.dispatchEvent(
            new PointerEvent('pointerdown', { ...MOUSE, pointerType: 'touch' }),
          )
        },
      ],
    ],
    // A touch closes it as it taps or moves away, not as it touches down
    // (our layer's touch rule, every member's since its switch: a tap is
    // pinned closing it)
    flips: [
      {
        step: 'touched down outside',
        today: {
          popup: 'unmounted',
          focus: 'trigger',
          highlighted: null,
          rows: [],
          search: null,
          attributes: null,
          trigger: {
            expanded: 'false',
            haspopup: 'dialog',
            popupOpen: false,
            disabled: false,
            controls: null,
          },
          covering: 'spot',
          scrollLocked: false,
          marked: [],
          hidden: [],
          guards: 0,
        },
        ours: {
          popup: 'open',
          focus: 'input',
          highlighted: 'Apple',
          rows: ['Apple', 'Banana', 'Cherry'],
          search: '',
          attributes: {
            role: 'dialog',
            modal: null,
            labelled: false,
            nested: false,
            nestedOpen: false,
            nestedDialogs: '0',
            subpage: false,
            ending: false,
            tabIndex: '-1',
          },
          trigger: {
            expanded: 'true',
            haspopup: 'dialog',
            popupOpen: true,
            disabled: false,
            controls: 'popup',
          },
          covering: 'cover',
          scrollLocked: true,
          marked: ['backdrop', 'guard', 'guard', 'page'],
          hidden: ['backdrop', 'page'],
          guards: 2,
        },
      },
      {
        today: [
          'root: true trigger-press',
          'touched the presentation',
          'root: false outside-press',
        ],
        ours: ['root: true trigger-press', 'touched the presentation'],
      },
    ],
    premise: (today) => {
      expect(at(today, 'touched down outside').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'touched the presentation',
        'root: false outside-press',
      ])
    },
  },
  {
    name: 'modal: a tap on the cover closes it (outside-press)',
    steps: [
      opened,
      [
        'tapped outside',
        () => tap(document.elementFromPoint(30, 420) as Element),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'tapped outside').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'not modal: a tap outside closes it (outside-press)',
    scene: { modal: false },
    steps: [
      opened,
      ['tapped outside', () => tap(byTestId('outside') as Element)],
    ],
    premise: (today) => {
      expect(at(today, 'tapped outside').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false outside-press',
        'outside: click',
      ])
    },
  },
  {
    name: 'not modal: a press on a button outside closes it (outside-press), focus there',
    scene: { modal: false },
    steps: [opened, click('outside')],
    premise: (today) => {
      expect(at(today, 'outside clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'outside',
      })
      // The press closes it as it goes down; its click is the button's
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false outside-press',
        'outside: click',
      ])
    },
  },
  {
    name: 'not modal: a touch outside closes it as it touches down, focus back on the trigger',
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
    // A touch closes it as it taps or moves away, not as it touches down
    // (a tap is pinned closing it)
    flips: [
      {
        step: 'touched down outside',
        today: {
          popup: 'unmounted',
          focus: 'trigger',
          highlighted: null,
          rows: [],
          search: null,
          attributes: null,
          trigger: {
            expanded: 'false',
            haspopup: 'dialog',
            popupOpen: false,
            disabled: false,
            controls: null,
          },
          marked: [],
          guards: 0,
        },
        ours: {
          popup: 'open',
          focus: 'input',
          highlighted: 'Apple',
          rows: ['Apple', 'Banana', 'Cherry'],
          search: '',
          attributes: {
            role: 'dialog',
            modal: null,
            labelled: false,
            nested: false,
            nestedOpen: false,
            nestedDialogs: '0',
            subpage: false,
            ending: false,
            tabIndex: '-1',
          },
          trigger: {
            expanded: 'true',
            haspopup: 'dialog',
            popupOpen: true,
            disabled: false,
            controls: 'popup',
          },
          marked: ['guard', 'guard', 'page'],
          guards: 4,
        },
      },
      {
        today: ['root: true trigger-press', 'root: false outside-press'],
        ours: ['root: true trigger-press'],
      },
    ],
    premise: (today) => {
      expect(at(today, 'touched down outside')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'not modal: a click outside no press made (a script’s click()) closes it (outside-press)',
    scene: { modal: false },
    steps: [
      opened,
      [
        'clicked outside, no press',
        () => (byTestId('outside') as HTMLElement).click(),
      ],
    ],
    // The same changes, in another order: our layer decides the click once
    // its dispatch is over, after the button's own handler
    flips: [
      {
        today: [
          'root: true trigger-press',
          'root: false outside-press',
          'outside: click',
        ],
        ours: [
          'root: true trigger-press',
          'outside: click',
          'root: false outside-press',
        ],
      },
    ],
    premise: (today) => {
      expect(at(today, 'clicked outside, no press').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false outside-press',
        'outside: click',
      ])
    },
  },
  {
    name: 'not modal: a right press outside closes it',
    scene: { modal: false },
    steps: [
      opened,
      pressAt('outside', 'right-pressed outside', { button: 'right' }),
    ],
    premise: (today) => {
      expect(at(today, 'right-pressed outside').popup).toBe('unmounted')
    },
  },
  {
    name: 'not modal: a label in the popup clicking an input outside closes it, focus on that input',
    scene: { modal: false, popupLabel: true },
    steps: [opened, click('popup-label')],
    premise: (today) => {
      expect(at(today, 'popup-label clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'ext',
      })
    },
  },
  {
    name: 'not modal: focus moved out by a script leaves it open',
    scene: { modal: false },
    steps: [opened, focusOn('after')],
    premise: (today) => {
      expect(at(today, 'after focused')).toMatchObject({
        popup: OPEN,
        focus: 'after',
      })
      expect(today.changes).toEqual(['root: true trigger-press'])
    },
  },
  {
    name: 'trap-focus: the page hidden, its scroll not locked, no cover; a press outside closes it',
    scene: { modal: 'trap-focus' },
    steps: [opened, click('outside')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        scrollLocked: false,
        hidden: ['page'],
        covering: 'spot',
      })
      expect(at(today, 'outside clicked').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false outside-press',
        'outside: click',
      ])
    },
  },
  {
    name: 'trap-focus: Tab from a button in the popup, its last, wraps to its input',
    scene: { modal: 'trap-focus', popupButton: true },
    steps: [opened, click('popup-button'), keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'Tab')).toMatchObject({ popup: OPEN, focus: 'input' })
    },
  },

  // The backdrop part
  {
    name: 'a backdrop part: a press on it closes it as it goes down (outside-press)',
    scene: { backdrop: true },
    steps: [
      opened,
      [
        'backdrop pressed down',
        () =>
          (byTestId('backdrop') as Element).dispatchEvent(
            new PointerEvent('pointerdown', MOUSE),
          ),
      ],
    ],
    premise: (today) => {
      expect(at(today, 'opened').covering).toBe('backdrop')
      expect(at(today, 'backdrop pressed down').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'a backdrop part: a click on it closes it, focus back on the trigger',
    scene: { backdrop: true },
    steps: [opened, pressAt('spot', 'pressed outside')],
    premise: (today) => {
      expect(at(today, 'pressed outside')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'pressed on the backdrop',
        'root: false outside-press',
      ])
    },
  },
  {
    name: 'a backdrop part whose consumer skips its handler (preventBaseUIHandler): its press down leaves it open, its click closes it',
    scene: { backdrop: true, backdropSkipped: true },
    steps: [
      opened,
      [
        'backdrop pressed down',
        () =>
          (byTestId('backdrop') as Element).dispatchEvent(
            new PointerEvent('pointerdown', MOUSE),
          ),
      ],
      pressAt('spot', 'backdrop clicked'),
    ],
    premise: (today) => {
      expect(at(today, 'backdrop pressed down').popup).toBe(OPEN)
      expect(at(today, 'backdrop clicked').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },
  {
    name: 'not modal with a backdrop part: a press on it closes it',
    scene: { modal: false, backdrop: true },
    steps: [opened, pressAt('spot', 'pressed outside')],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        covering: 'backdrop',
        scrollLocked: false,
      })
      expect(at(today, 'pressed outside').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('root: false outside-press')
    },
  },

  // Tab and focus
  {
    name: 'Tab and Shift+Tab in its input do nothing (no focus zones: its Tab is inert), modal or not',
    steps: [
      opened,
      keys('Tab', '{Tab}'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      for (const step of ['Tab', 'Shift+Tab']) {
        expect(at(today, step)).toMatchObject({ popup: OPEN, focus: 'input' })
      }
    },
  },
  {
    name: 'not modal: Tab and Shift+Tab in its input do nothing',
    scene: { modal: false },
    steps: [
      opened,
      keys('Tab', '{Tab}'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      for (const step of ['Tab', 'Shift+Tab']) {
        expect(at(today, step)).toMatchObject({ popup: OPEN, focus: 'input' })
      }
    },
  },
  {
    name: 'modal: Tab from a button in the popup, its last, wraps to its input',
    scene: { popupButton: true },
    steps: [
      opened,
      click('popup-button'),
      keys('Tab', '{Tab}'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      expect(at(today, 'popup-button clicked').focus).toBe('popup-button')
      // Shift+Tab, back in its input, is inert again
      for (const step of ['Tab', 'Shift+Tab']) {
        expect(at(today, step)).toMatchObject({ popup: OPEN, focus: 'input' })
      }
    },
  },
  {
    name: 'not modal: Tab from a button in the popup, its last, leaves it for the page past its trigger and closes it (focus-out)',
    scene: { modal: false, popupButton: true },
    steps: [opened, click('popup-button'), keys('Tab', '{Tab}')],
    premise: (today) => {
      expect(at(today, 'popup-button clicked').focus).toBe('popup-button')
      expect(at(today, 'Tab')).toMatchObject({
        popup: 'unmounted',
        focus: 'after',
      })
      expect(today.changes.at(-1)).toBe('root: false focus-out')
    },
  },
  {
    name: 'not modal: Shift+Tab from a button in the popup goes back to its input',
    scene: { modal: false, popupButton: true },
    steps: [
      opened,
      click('popup-button'),
      keys('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (today) => {
      expect(at(today, 'Shift+Tab')).toMatchObject({
        popup: OPEN,
        focus: 'input',
      })
    },
  },
  {
    name: 'a tap on the trigger opens it (trigger-press), focus in its input',
    steps: [
      [
        'tapped',
        async () => {
          tap(byTestId('trigger') as Element)
        },
      ],
    ],
    premise: (today) => {
      expect(at(today, 'tapped')).toMatchObject({ popup: OPEN, focus: 'input' })
      expect(today.changes).toEqual(['root: true trigger-press'])
    },
  },
  {
    name: 'a row clicked: picked, it closes it (item-press), focus back on the trigger',
    steps: [opened, click('Banana')],
    premise: (today) => {
      expect(at(today, 'Banana clicked')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'picked: Banana',
        'root: false item-press',
      ])
    },
  },

  // Keys
  {
    name: 'arrows, Home and End move the highlight and stay in the popup; letters reach the page',
    steps: [
      opened,
      keys('ArrowDown', '{ArrowDown}'),
      keys('End', '{End}'),
      keys('Home', '{Home}'),
      keys('ArrowUp', '{ArrowUp}'),
      typed('b'),
    ],
    premise: (today) => {
      expect(at(today, 'ArrowDown')).toMatchObject({
        highlighted: 'Banana',
        reached: [],
      })
      expect(at(today, 'End').reached).toEqual([])
      expect(at(today, 'Home').reached).toEqual([])
      expect(at(today, 'typed b').reached).toEqual(['b'])
    },
  },
  {
    name: 'Enter picks the highlighted row and closes it (item-press)',
    steps: [opened, keys('ArrowDown', '{ArrowDown}'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'Enter').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'picked: Banana',
        'root: false item-press',
      ])
    },
  },
  {
    name: 'typing filters the rows (its letters reach the page); no match shows Empty, and Enter then reaches the page',
    steps: [opened, typed('an'), typed('zz'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'typed an').rows).toEqual(['Banana'])
      expect(at(today, 'typed zz')).toMatchObject({ rows: [], empty: true })
      expect(at(today, 'Enter')).toMatchObject({ popup: OPEN })
      expect(at(today, 'Enter').reached).toContain('Enter')
    },
  },
  {
    name: 'an Escape that closes it doesn’t reach the page',
    steps: [opened, typed('a'), keys('Escape', '{Escape}')],
    premise: (today) => {
      expect(at(today, 'typed a').reached).toEqual(['a'])
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        reached: [],
      })
    },
  },

  // Subpages, data
  {
    name: 'a subpage: its row opens it, focus in its input; Backspace in it goes back; Escape in it closes the menu (reported as item-press, behaviour-pins.test.tsx)',
    scene: { subpage: true },
    steps: [
      opened,
      click('more'),
      keys('Backspace', '{Backspace}'),
      click('more', 'more clicked again'),
      keys('Escape', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'more clicked')).toMatchObject({
        popup: OPEN,
        focus: 'more-input',
        rows: MORE,
        attributes: { subpage: true },
      })
      expect(at(today, 'Backspace')).toMatchObject({
        focus: 'input',
        attributes: { subpage: false },
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false item-press',
      ])
    },
  },
  {
    name: 'a subpage open as it closes: opened again, it’s back on its root page',
    scene: { subpage: true },
    steps: [opened, click('more'), keys('Escape', '{Escape}'), opened],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        focus: 'input',
        attributes: { subpage: false },
      })
    },
  },
  {
    name: 'data-first rows: shown, filtered and picked as JSX rows are',
    scene: { data: 'static' },
    steps: [opened, typed('ch'), keys('Enter', '{Enter}')],
    premise: (today) => {
      expect(at(today, 'opened').rows).toEqual(FRUIT)
      expect(at(today, 'typed ch').rows).toEqual(['Cherry'])
      expect(at(today, 'Enter').popup).toBe('unmounted')
      expect(today.changes).toContain('picked: Cherry')
    },
  },
  {
    name: 'async content: the loader’s rows once it answers',
    scene: { data: 'async' },
    steps: [opened, typed('x')],
    premise: (today) => {
      expect(at(today, 'typed x').rows).toEqual(['Found-x'])
    },
  },

  // Presence
  {
    name: 'kept mounted: closing completes (onOpenChangeComplete), the popup closed and hidden, not unmounted; it opens again',
    scene: { keepMounted: true },
    steps: [opened, keys('Escape', '{Escape}'), opened],
    premise: (today) => {
      expect(at(today, 'Escape').popup).toBe('closed, hidden')
      expect(at(today, 'opened').popup).toBe(OPEN)
      expect(today.changes).toContain('complete: false')
    },
  },
  {
    name: 'an exit transition: mid-exit it fades; after it, it unmounts and completes',
    scene: { exit: true },
    steps: [opened, keys('Escape', '{Escape}'), pause('exited', 500)],
    premise: (today) => {
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'closed',
        leaving: { fading: true },
      })
      expect(at(today, 'exited').popup).toBe('unmounted')
      expect(today.changes.at(-1)).toBe('complete: false')
    },
  },

  // Nesting
  {
    name: 'a CommandMenu in its popup: its trigger opens it, the outer one counting it; Escape closes the inner one, then the outer',
    scene: { nested: true },
    steps: [
      opened,
      click('inner-trigger'),
      keys('Escape', '{Escape}'),
      keys('Escape again', '{Escape}'),
    ],
    premise: (today) => {
      expect(at(today, 'inner-trigger clicked')).toMatchObject({
        popup: OPEN,
        inner: OPEN,
        focus: 'inner-input',
        attributes: { nestedOpen: true, nestedDialogs: '1' },
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: OPEN,
        inner: 'unmounted',
        focus: 'inner-trigger',
        attributes: { nestedOpen: false },
      })
      expect(at(today, 'Escape again').popup).toBe('unmounted')
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'inner: true trigger-press',
        'inner: false escape-key',
        'root: false escape-key',
      ])
    },
  },
  {
    name: 'a CommandMenu in its popup: a press on the page closes the inner one',
    scene: { nested: true },
    steps: [opened, click('inner-trigger'), pressAt('spot', 'pressed outside')],
    premise: (today) => {
      expect(at(today, 'pressed outside').inner).toBe('unmounted')
      expect(today.changes).toContain('inner: false outside-press')
    },
  },
  {
    name: 'inside a Base UI Dialog: open, the dialog counts it; Escape closes it, then the dialog',
    scene: { inDialog: true },
    steps: [
      opened,
      keys('Escape', '{Escape}'),
      keys('Escape again', '{Escape}'),
    ],
    // A Base UI Dialog around it doesn't count it, nor is it nested in it
    // (UI-700 decision 2a); the Dialog's popup hidden through its portal
    flips: [
      {
        step: 'opened',
        today: {
          attributes: {
            role: 'dialog',
            modal: null,
            labelled: false,
            nested: true,
            nestedOpen: false,
            nestedDialogs: '0',
            subpage: false,
            ending: false,
            tabIndex: '-1',
          },
          dialog: { open: true, nestedOpen: true, nestedDialogs: '1' },
          marked: [
            'backdrop',
            'backdrop',
            'dialog',
            'guard',
            'guard',
            'guard',
            'guard',
            'page',
          ],
          hidden: ['backdrop', 'backdrop', 'dialog', 'page'],
        },
        ours: {
          attributes: {
            role: 'dialog',
            modal: null,
            labelled: false,
            nested: false,
            nestedOpen: false,
            nestedDialogs: '0',
            subpage: false,
            ending: false,
            tabIndex: '-1',
          },
          dialog: { open: true, nestedOpen: false, nestedDialogs: '0' },
          marked: [
            'backdrop',
            'backdrop',
            'div',
            'guard',
            'guard',
            'guard',
            'guard',
            'page',
          ],
          hidden: ['backdrop', 'backdrop', 'div', 'page'],
        },
      },
    ],
    premise: (today) => {
      expect(at(today, 'opened')).toMatchObject({
        popup: OPEN,
        focus: 'input',
        dialog: { open: true, nestedOpen: true, nestedDialogs: '1' },
        attributes: { nested: true },
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
        dialog: { open: true, nestedOpen: false },
      })
      expect(at(today, 'Escape again').dialog).toBeNull()
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'root: false escape-key',
        'dialog: false escape-key',
      ])
    },
  },
  {
    name: 'inside a Base UI Dialog: a press on the page closes it, the dialog staying',
    scene: { inDialog: true },
    steps: [opened, pressAt('spot', 'pressed outside')],
    // A Base UI Dialog around it doesn't count it, nor is it nested in it
    // (UI-700 decision 2a); the Dialog's popup hidden through its portal
    flips: [
      {
        step: 'opened',
        today: {
          attributes: {
            role: 'dialog',
            modal: null,
            labelled: false,
            nested: true,
            nestedOpen: false,
            nestedDialogs: '0',
            subpage: false,
            ending: false,
            tabIndex: '-1',
          },
          dialog: { open: true, nestedOpen: true, nestedDialogs: '1' },
          marked: [
            'backdrop',
            'backdrop',
            'dialog',
            'guard',
            'guard',
            'guard',
            'guard',
            'page',
          ],
          hidden: ['backdrop', 'backdrop', 'dialog', 'page'],
        },
        ours: {
          attributes: {
            role: 'dialog',
            modal: null,
            labelled: false,
            nested: false,
            nestedOpen: false,
            nestedDialogs: '0',
            subpage: false,
            ending: false,
            tabIndex: '-1',
          },
          dialog: { open: true, nestedOpen: false, nestedDialogs: '0' },
          marked: [
            'backdrop',
            'backdrop',
            'div',
            'guard',
            'guard',
            'guard',
            'guard',
            'page',
          ],
          hidden: ['backdrop', 'backdrop', 'div', 'page'],
        },
      },
    ],
    premise: (today) => {
      expect(at(today, 'pressed outside')).toMatchObject({
        popup: 'unmounted',
        dialog: { open: true },
      })
      expect(today.changes).toEqual([
        'root: true trigger-press',
        'pressed on the cover',
        'root: false outside-press',
      ])
    },
  },

  // Two menus
  {
    name: 'two menus open (defaultOpen, not modal), focus on the page: Escape closes both',
    scene: { defaultOpen: true, second: true, modal: false },
    steps: [focusOn('before'), keys('Escape', '{Escape}')],
    // Escape closes the topmost popup alone, page-wide: the one opened last
    flips: [
      {
        step: 'Escape',
        today: {
          popup: 'unmounted',
          highlighted: null,
          rows: [],
          search: null,
          attributes: null,
          trigger: {
            expanded: 'false',
            haspopup: 'dialog',
            popupOpen: false,
            disabled: false,
            controls: null,
          },
          marked: [],
          guards: 0,
        },
        ours: {
          popup: 'open',
          highlighted: 'Apple',
          rows: ['Apple', 'Banana', 'Cherry'],
          search: '',
          attributes: {
            role: 'dialog',
            modal: null,
            labelled: false,
            nested: false,
            nestedOpen: false,
            nestedDialogs: '0',
            subpage: false,
            ending: false,
            tabIndex: '-1',
          },
          trigger: {
            expanded: 'true',
            haspopup: 'dialog',
            popupOpen: true,
            disabled: false,
            controls: 'popup',
          },
          marked: ['guard', 'guard', 'page'],
          guards: 4,
        },
      },
      {
        today: ['root: false escape-key', 'second: false escape-key'],
        ours: ['second: false escape-key'],
      },
    ],
    premise: (today) => {
      expect(at(today, 'before focused')).toMatchObject({
        popup: OPEN,
        second: OPEN,
      })
      expect(at(today, 'Escape')).toMatchObject({
        popup: 'unmounted',
        second: 'unmounted',
      })
      expect([...today.changes].sort()).toEqual([
        'root: false escape-key',
        'second: false escape-key',
      ])
    },
  },
  {
    name: 'two menus, not modal: the second’s trigger pressed while the first is open closes the first, opens the second',
    scene: { second: true, modal: false },
    steps: [opened, click('second-trigger')],
    premise: (today) => {
      expect(at(today, 'second-trigger clicked')).toMatchObject({
        popup: 'unmounted',
        second: OPEN,
        focus: 'second-input',
      })
      expect([...today.changes].sort()).toEqual(
        [
          'root: true trigger-press',
          'root: false outside-press',
          'second: true trigger-press',
        ].sort(),
      )
    },
  },
]

describe('today’s CommandMenu, pinned before it moves onto our own layer', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      const result = await run(script)
      const today = asToday(result, script.flips ?? [])
      script.premise(today)
      expect(transcript(today)).toMatchSnapshot()
    })
  }
})

// Ours only, approved apart from the old CommandMenu (UI-801): a non-modal
// command menu's backdrop part inside a modal Base UI Dialog, pressed,
// closes the menu alone. The old one's, measured on HEAD's tree before the
// switch (ad591b48, this scene): its part sat in the Dialog's portal, under
// the Dialog's own backdrop, so the press landed on that backdrop ("pressed
// on the cover"), and the menu and the Dialog both closed
// (`root: false outside-press`, `dialog: false outside-press`), focus on
// `body`
describe('CommandMenu on our own layer, apart from the old one', () => {
  // The old one, measured on HEAD's tree before the switch (ad591b48, this
  // scene): a dialog nested in the Base UI Dialog, its backdrop part not
  // rendered (Base UI's nested dialogs render none unless `forceRender`),
  // the press landing on its own cover ("pressed on the cover"), closing the
  // menu alone. Ours isn't nested there (UI-700 decision 2a): its part
  // renders, as a top-level menu's
  it('modal, inside a modal Base UI Dialog: its backdrop part renders; a press on it closes the menu alone', async () => {
    let part = ''
    const result = await run({
      scene: { inDialog: true, backdrop: true },
      steps: [
        opened,
        [
          'part read',
          () => {
            const backdrop = byTestId('backdrop')
            part = backdrop
              ? `${backdrop.getClientRects().length > 0 ? 'shown' : 'hidden'}, nested: ${backdrop.hasAttribute('data-nested')}`
              : 'not rendered'
          },
        ],
        pressAt('spot', 'pressed outside'),
      ],
    })

    expect(part).toBe('shown, nested: false')
    expect(at(result, 'opened')).toMatchObject({
      popup: OPEN,
      covering: 'backdrop',
      dialog: { open: true },
    })
    expect(at(result, 'pressed outside')).toMatchObject({
      popup: 'unmounted',
      focus: 'trigger',
      dialog: { open: true },
    })
    expect(result.changes).toEqual([
      'root: true trigger-press',
      'pressed on the backdrop',
      'root: false outside-press',
    ])
  })

  it('not modal, inside a modal Base UI Dialog: a press on its backdrop part closes the menu alone', async () => {
    const result = await run({
      scene: { inDialog: true, modal: false, backdrop: true },
      steps: [opened, pressAt('spot', 'pressed on the backdrop part')],
    })

    expect(at(result, 'opened')).toMatchObject({
      popup: OPEN,
      covering: 'backdrop',
      dialog: { open: true },
    })
    expect(at(result, 'pressed on the backdrop part')).toMatchObject({
      popup: 'unmounted',
      focus: 'trigger',
      dialog: { open: true },
    })
    expect(result.changes).toEqual([
      'root: true trigger-press',
      'pressed on the backdrop',
      'root: false outside-press',
    ])
  })
})
