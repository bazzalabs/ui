import { Popover } from '@base-ui/react/popover'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { DropdownMenu } from '../index.js'

// ============================================================================
// DropdownMenu's handle and its detached triggers (UI-786) against Base UI's
// popover's (`Popover.createHandle()`, `Popover.Trigger` with `handle` and
// `payload`, the root's `children` function, `triggerId` and
// `defaultTriggerId`): triggers rendered outside the root's React tree, the
// handle's `open`, `close` and `isOpen`, a root mounting after its
// triggers, two roots on one handle, and the active trigger unmounting. The
// same page, the same script; Base UI's premise is asserted first, then
// ours must match it whole, but for what's the menu's own (`menuOwn`: its
// List takes focus on a hover's open, where Base UI's popover moves none).
// ============================================================================

interface Scene {
  /** The triggers open on hover, at once. */
  hover?: boolean
  /** The first root isn't on the page until a script shows it. */
  rootLater?: boolean
  /**
   * A third trigger with the handle, inside another root's tree (a root of
   * its own, with no handle).
   */
  insideOther?: boolean
  /** The page opens it from `first` with the handle as it mounts. */
  openOnMount?: 'effect' | 'layout effect'
  /** Its root before its triggers on the page. */
  rootFirst?: boolean
  /** The root open at first, from the trigger it names (`defaultTriggerId`). */
  defaultTriggerId?: string
  /** The root controlled open, from the trigger it names (`triggerId`). */
  triggerId?: string
  /** A trigger with the handle inside its own root (`own`). */
  insideOwn?: boolean
  /** The consumer cancels an open change from `second`. */
  cancelSecond?: boolean
  /** The second trigger disabled. */
  disabledSecond?: boolean
  /** The first trigger alone opens on hover, at once, closing 500ms after. */
  hoverFirst?: boolean
}

/** What a script sets on the page as it runs. */
interface PageState {
  root: boolean
  /** A second root on the same handle. */
  secondRoot: boolean
  /** The first trigger on the page. */
  first: boolean
}

interface Handle {
  open(id: string): void
  close(): void
  readonly isOpen: boolean
}

let changes: string[] = []
let handle: Handle | null = null
let setPage: ((changes: Partial<PageState>) => void) | null = null

function usePage(scene: Scene): PageState {
  const [page, setState] = React.useState<PageState>({
    root: !scene.rootLater,
    secondRoot: false,
    first: true,
  })
  React.useEffect(() => {
    setPage = (next) => setState((current) => ({ ...current, ...next }))
    return () => {
      setPage = null
    }
  }, [])
  return page
}

const onOpenChange =
  (root: string, scene: Scene) =>
  (
    open: boolean,
    details: {
      reason: string
      trigger?: Element | undefined
      cancel(): void
    },
  ) => {
    changes.push(
      `${root}: ${open} ${details.reason} ${details.trigger?.id ?? '-'}`,
    )
    if (scene.cancelSecond && details.trigger?.id === 'second') {
      details.cancel()
    }
  }

/** Opens it from `first` as the page mounts, as `scene` says. */
function useOpenOnMount(scene: Scene, own: Handle) {
  const open = () => {
    try {
      own.open('first')
    } catch {
      changes.push('open on mount: threw')
    }
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: as the page mounts alone
  React.useEffect(() => {
    if (scene.openOnMount === 'effect') open()
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: as the page mounts alone
  React.useLayoutEffect(() => {
    if (scene.openOnMount === 'layout effect') open()
  }, [])
}

const triggerProps = (scene: Scene, id: string) => ({
  id,
  payload: `${id} payload`,
  ...(scene.hover ? { openOnHover: true, delay: 0 } : {}),
  // A close delay, so the press elsewhere comes before the hover's close
  ...(scene.hoverFirst && id === 'first'
    ? { openOnHover: true, delay: 0, closeDelay: 500 }
    : {}),
  ...(scene.disabledSecond && id === 'second' ? { disabled: true } : {}),
  children: id,
})

/** The root's opening props: open at first, or controlled open. */
const rootProps = (scene: Scene) => ({
  ...(scene.defaultTriggerId !== undefined
    ? { defaultOpen: true, defaultTriggerId: scene.defaultTriggerId }
    : {}),
  ...(scene.triggerId !== undefined
    ? { open: true, triggerId: scene.triggerId }
    : {}),
})

/** The page around the roots and triggers, the same for both. */
function Layout(props: {
  scene: Scene
  page: PageState
  root: (name: string) => React.ReactNode
  trigger: (id: string) => React.ReactNode
  other: React.ReactNode
}) {
  const { scene, page, root, trigger } = props
  return (
    <div style={{ display: 'flex', gap: 120, padding: '100px 20px' }}>
      <button type="button" id="before">
        before
      </button>
      {scene.rootFirst && page.root && root('popup')}
      {page.first && trigger('first')}
      {trigger('second')}
      <button type="button" id="after">
        after
      </button>
      {!scene.rootFirst && page.root && root('popup')}
      {page.secondRoot && root('popup-b')}
      {scene.insideOther && props.other}
    </div>
  )
}

/** Base UI's: its popup a listbox that takes focus, as the menu's List. */
function Base(props: { scene: Scene }) {
  const { scene } = props
  const page = usePage(scene)
  const [own] = React.useState(() => Popover.createHandle<string>())
  handle = own
  useOpenOnMount(scene, own)
  return (
    <Layout
      scene={scene}
      page={page}
      root={(name) => (
        <Popover.Root
          handle={own}
          onOpenChange={onOpenChange(name, scene)}
          {...rootProps(scene)}
        >
          {({ payload }) => (
            <>
              {scene.insideOwn && name === 'popup' && (
                <Popover.Trigger handle={own} {...triggerProps(scene, 'own')} />
              )}
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid={name}>
                    <div
                      role="listbox"
                      tabIndex={0}
                      data-name={`${name} inside`}
                    >
                      <span data-testid={`${name}-payload`}>
                        {String(payload ?? 'none')}
                      </span>
                    </div>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </>
          )}
        </Popover.Root>
      )}
      trigger={(id) => (
        <Popover.Trigger handle={own} {...triggerProps(scene, id)} />
      )}
      other={
        <Popover.Root>
          <Popover.Trigger handle={own} {...triggerProps(scene, 'third')} />
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup-c">other</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      }
    />
  )
}

function Ours(props: { scene: Scene }) {
  const { scene } = props
  const page = usePage(scene)
  const [own] = React.useState(() => DropdownMenu.createHandle<string>())
  handle = own
  useOpenOnMount(scene, own)
  return (
    <Layout
      scene={scene}
      page={page}
      root={(name) => (
        // Not modal, as Base UI's popover isn't by default
        <DropdownMenu.Root
          handle={own}
          modal={false}
          onOpenChange={onOpenChange(name, scene)}
          {...rootProps(scene)}
        >
          {({ payload }) => (
            <>
              {scene.insideOwn && name === 'popup' && (
                <DropdownMenu.Trigger
                  handle={own}
                  {...triggerProps(scene, 'own')}
                />
              )}
              <DropdownMenu.Portal>
                <DropdownMenu.Positioner>
                  <DropdownMenu.Popup data-testid={name}>
                    <DropdownMenu.Surface>
                      <DropdownMenu.List data-name={`${name} inside`}>
                        <DropdownMenu.Item data-testid={`${name}-payload`}>
                          {String(payload ?? 'none')}
                        </DropdownMenu.Item>
                      </DropdownMenu.List>
                    </DropdownMenu.Surface>
                  </DropdownMenu.Popup>
                </DropdownMenu.Positioner>
              </DropdownMenu.Portal>
            </>
          )}
        </DropdownMenu.Root>
      )}
      trigger={(id) => (
        <DropdownMenu.Trigger handle={own} {...triggerProps(scene, id)} />
      )}
      other={
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger
            handle={own}
            {...triggerProps(scene, 'third')}
          />
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup data-testid="popup-c">
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.Item>other</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      }
    />
  )
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

const triggerOf = (id: string) => document.getElementById(id)
const popupOf = (name: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${name}"]`)

function popupSample(name: string) {
  const popup = popupOf(name)
  if (!popup) return 'unmounted'
  const rect = popup.getBoundingClientRect()
  const centre = rect.left + rect.width / 2
  let under: [string, number] | null = null
  for (const id of ['first', 'second']) {
    const own = triggerOf(id)?.getBoundingClientRect()
    if (!own) continue
    const distance = Math.abs(own.left + own.width / 2 - centre)
    if (!under || distance < under[1]) under = [id, distance]
  }
  return {
    open: popup.hasAttribute('data-open'),
    payload:
      document.querySelector(`[data-testid="${name}-payload"]`)?.textContent ??
      null,
    under: under?.[0] ?? null,
  }
}

function triggerSample(id: string) {
  const element = triggerOf(id)
  if (!element) return 'unmounted'
  const controls = element.getAttribute('aria-controls')
  return {
    'aria-expanded': element.getAttribute('aria-expanded'),
    'aria-controls':
      controls === null
        ? null
        : controls === popupOf('popup')?.id
          ? 'popup'
          : controls === popupOf('popup-b')?.id
            ? 'popup-b'
            : 'other',
    'data-popup-open': element.getAttribute('data-popup-open'),
  }
}

function describeFocus(): string {
  const active = document.activeElement
  if (!active || active === document.body) return 'body'
  const name = active.getAttribute('data-name')
  if (name) return name
  if (active.id) return active.id
  return active.textContent ?? active.tagName
}

function sample() {
  return {
    popup: popupSample('popup'),
    'popup-b': popupSample('popup-b'),
    'popup-c': popupSample('popup-c'),
    isOpen: handle?.isOpen ?? null,
    focus: describeFocus(),
    first: triggerSample('first'),
    second: triggerSample('second'),
  }
}

type Sample = ReturnType<typeof sample>
type Step = readonly [string, () => Promise<unknown> | unknown]

interface Script {
  readonly name: string
  readonly scene?: Scene
  readonly steps: readonly Step[]
  readonly premise: (base: Result) => void
  /**
   * What's the menu's own, apart from its triggers: a step's fields as
   * ours has them, where Base UI's popover differs.
   */
  readonly menuOwn?: readonly (readonly [string, Partial<Sample>])[]
  /** The open changes ours reports, where the menu's own differ. */
  readonly menuOwnChanges?: readonly string[]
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
  Page: React.ComponentType<{ scene: Scene }>,
  script: Script,
): Promise<Result> {
  changes = []
  await resetBrowserPointer()
  const view = render(<Page scene={script.scene ?? {}} />)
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
const focus = (id: string): Step => [
  `${id} focused`,
  () => act(() => triggerOf(id)?.focus()),
]
const set = (name: string, changes: Partial<PageState>): Step => [
  name,
  () =>
    act(() => {
      setPage?.(changes)
    }),
]
/** Calls the handle, recording whether it threw. */
const call = (name: string, use: (handle: Handle) => void): Step => [
  name,
  () =>
    act(() => {
      try {
        if (handle) use(handle)
      } catch {
        changes.push(`${name}: threw`)
      }
    }),
]

const OPEN = { 'aria-expanded': 'true', 'aria-controls': 'popup' }
const CLOSED = { 'aria-expanded': 'false', 'aria-controls': null }

/** The handle opening it as the page mounts, from an effect of `kind`. */
const openOnMount = (
  kind: 'effect' | 'layout effect',
  rootFirst: boolean,
): Script => ({
  name: `the handle opens it from a mount ${kind}, its root ${rootFirst ? 'before' : 'after'} its triggers`,
  scene: { openOnMount: kind, rootFirst },
  steps: [],
  premise: (base) => {
    expect(at(base, 'rendered')).toMatchObject({
      popup: { open: true, payload: 'first payload', under: 'first' },
      isOpen: true,
      first: OPEN,
    })
    expect(base.changes).toEqual(['popup: true imperative-action first'])
  },
})

const scripts: Script[] = [
  openOnMount('effect', false),
  openOnMount('effect', true),
  openOnMount('layout effect', false),
  openOnMount('layout effect', true),
  {
    name: 'Tab out of its end closes it, telling the guard after its trigger',
    steps: [click('first'), press('Tab', '{Tab}')],
    premise: (base) => {
      expect(at(base, 'first clicked').focus).toBe('popup inside')
      expect(at(base, 'Tab').popup).toBe('unmounted')
      // The guard has no id
      expect(base.changes).toEqual([
        'popup: true trigger-press first',
        'popup: false focus-out ',
      ])
    },
    // The menu's own Tab handling (its List's) closes it, from no trigger,
    // before Base UI's focus guard would, which reports itself as the
    // trigger
    menuOwnChanges: [
      'popup: true trigger-press first',
      'popup: false focus-out -',
    ],
  },
  {
    name: 'a detached trigger opens and closes it, and focus comes back to it',
    steps: [click('first'), press('Escape', '{Escape}'), click('first')],
    premise: (base) => {
      expect(at(base, 'rendered').first).toMatchObject(CLOSED)
      expect(at(base, 'first clicked')).toMatchObject({
        popup: { open: true, payload: 'first payload', under: 'first' },
        isOpen: true,
        focus: 'popup inside',
        first: OPEN,
        second: CLOSED,
      })
      expect(at(base, 'Escape')).toMatchObject({
        popup: 'unmounted',
        isOpen: false,
        focus: 'first',
      })
      expect(base.changes).toEqual([
        'popup: true trigger-press first',
        'popup: false escape-key -',
        'popup: true trigger-press first',
      ])
    },
  },
  {
    name: 'a trigger with the handle inside another root’s tree opens the handle’s root',
    scene: { insideOther: true },
    steps: [click('third')],
    premise: (base) => {
      expect(at(base, 'third clicked')).toMatchObject({
        popup: { open: true, payload: 'third payload' },
        'popup-c': 'unmounted',
      })
      expect(base.changes).toEqual(['popup: true trigger-press third'])
    },
  },
  {
    name: 'several detached triggers move it, and its payload',
    steps: [click('first'), click('second'), click('second')],
    premise: (base) => {
      expect(at(base, 'second clicked')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        first: CLOSED,
        second: OPEN,
      })
      expect(base.samples.at(-1)?.[1].popup).toBe('unmounted')
    },
  },
  {
    name: 'a hover opens it from a detached trigger, and moves it to another',
    scene: { hover: true },
    steps: [
      ['first hovered', () => userEvent.hover(triggerOf('first') as Element)],
      ['second hovered', () => userEvent.hover(triggerOf('second') as Element)],
    ],
    premise: (base) => {
      expect(at(base, 'first hovered')).toMatchObject({
        popup: { open: true, payload: 'first payload', under: 'first' },
        first: OPEN,
      })
      expect(at(base, 'second hovered')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        second: OPEN,
      })
    },
    // The menu's List takes focus on a hover's open, its own trigger's too
    // (UI-775), where Base UI's popover moves none
    menuOwn: [
      ['first hovered', { focus: 'popup inside' }],
      ['second hovered', { focus: 'popup inside' }],
    ],
  },
  {
    name: 'the keyboard on a detached trigger: Enter opens it, Escape closes it, Tab goes into it',
    steps: [
      focus('first'),
      press('Enter', '{Enter}'),
      press('Escape', '{Escape}'),
      press('Enter again', '{Enter}'),
      focus('first'),
      press('Tab', '{Tab}'),
      press('Shift+Tab', '{Shift>}{Tab}{/Shift}'),
    ],
    premise: (base) => {
      expect(at(base, 'Enter')).toMatchObject({
        popup: { open: true },
        focus: 'popup inside',
      })
      expect(at(base, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'first',
      })
      expect(at(base, 'Tab').focus).toBe('popup inside')
    },
    // The menu's own Shift+Tab handling (its List's) closes it and moves
    // focus before its trigger (UI-775), where Base UI's guard takes focus
    // back to the trigger, the popover open
    menuOwn: [
      [
        'Shift+Tab',
        {
          popup: 'unmounted',
          isOpen: false,
          focus: 'before',
          first: { ...CLOSED, 'data-popup-open': null },
        },
      ],
    ],
    menuOwnChanges: [
      'popup: true trigger-press first',
      'popup: false escape-key -',
      'popup: true trigger-press first',
      'popup: false focus-out -',
    ],
  },
  {
    name: 'its focus guards beside a detached trigger: Tab from the page onto the one before closes it',
    steps: [
      click('first'),
      [
        'before focused',
        () => act(() => document.getElementById('before')?.focus()),
      ],
      press('Tab', '{Tab}'),
    ],
    premise: (base) => {
      expect(at(base, 'before focused').popup).toMatchObject({ open: true })
      expect(base.changes[1]).toMatch(/^popup: false focus-out/)
      expect(at(base, 'Tab').popup).toBe('unmounted')
    },
  },
  {
    name: 'the handle opens it from a trigger, closes it, and throws for an id with no trigger',
    steps: [
      call('opened from second', (own) => own.open('second')),
      call('closed', (own) => own.close()),
      call('opened from nothing', (own) => own.open('missing')),
      call('opened from no trigger', (own) => own.open('')),
    ],
    premise: (base) => {
      expect(at(base, 'opened from second')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        isOpen: true,
        second: OPEN,
      })
      expect(at(base, 'closed')).toMatchObject({
        popup: 'unmounted',
        isOpen: false,
      })
      expect(base.changes).toEqual([
        'popup: true imperative-action second',
        'popup: false imperative-action -',
        'opened from nothing: threw',
        'popup: true imperative-action -',
      ])
    },
  },
  {
    name: 'before its root mounts: the triggers render closed, a press and the handle do nothing; once it mounts, they open it',
    scene: { rootLater: true },
    steps: [
      click('first'),
      call('opened by the handle', (own) => own.open('first')),
      set('root shown', { root: true }),
      [
        'first clicked again',
        () => userEvent.click(triggerOf('first') as Element),
      ],
    ],
    premise: (base) => {
      expect(at(base, 'first clicked')).toMatchObject({
        popup: 'unmounted',
        isOpen: false,
        first: CLOSED,
      })
      expect(at(base, 'opened by the handle').isOpen).toBe(false)
      expect(at(base, 'first clicked again')).toMatchObject({
        popup: { open: true, payload: 'first payload' },
        first: OPEN,
      })
      expect(base.changes).toEqual(['popup: true trigger-press first'])
    },
  },
  {
    name: 'two roots on one handle: the newest controls it, the one before takes over as it goes',
    steps: [
      set('second root shown', { secondRoot: true }),
      call('opened', (own) => own.open('first')),
      call('closed', (own) => own.close()),
      set('second root gone', { secondRoot: false }),
      call('opened again', (own) => own.open('first')),
    ],
    premise: (base) => {
      expect(at(base, 'opened')).toMatchObject({
        popup: 'unmounted',
        'popup-b': { open: true, payload: 'first payload' },
        first: { 'aria-expanded': 'true', 'aria-controls': 'popup-b' },
      })
      expect(at(base, 'opened again')).toMatchObject({
        popup: { open: true, payload: 'first payload' },
        'popup-b': 'unmounted',
        first: OPEN,
      })
      expect(base.changes).toEqual([
        'popup-b: true imperative-action first',
        'popup-b: false imperative-action -',
        'popup: true imperative-action first',
      ])
    },
  },
  {
    name: 'a second press on the trigger it’s open from closes it (`trigger-press`), and focus comes back to it',
    steps: [click('first'), click('first')],
    premise: (base) => {
      expect(at(base, 'first clicked')).toMatchObject({
        popup: { open: true, payload: 'first payload', under: 'first' },
        first: OPEN,
      })
      expect(base.samples.at(-1)?.[1]).toMatchObject({
        popup: 'unmounted',
        isOpen: false,
        focus: 'first',
        first: CLOSED,
      })
      expect(base.changes).toEqual([
        'popup: true trigger-press first',
        'popup: false trigger-press first',
      ])
    },
  },
  {
    name: 'open at first from the trigger `defaultTriggerId` names',
    scene: { defaultTriggerId: 'second' },
    steps: [click('second')],
    premise: (base) => {
      expect(at(base, 'rendered')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        first: CLOSED,
        second: OPEN,
      })
      expect(at(base, 'second clicked').popup).toBe('unmounted')
      expect(base.changes).toEqual(['popup: false trigger-press second'])
    },
  },
  {
    name: 'controlled open, from the trigger `triggerId` names',
    scene: { triggerId: 'second' },
    steps: [click('first')],
    premise: (base) => {
      expect(at(base, 'rendered')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        first: CLOSED,
        second: OPEN,
      })
      // Asked to open from the first, it stays where `triggerId` has it
      expect(at(base, 'first clicked')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        second: OPEN,
      })
      expect(base.changes).toEqual(['popup: true trigger-press first'])
    },
  },
  {
    name: 'the trigger it’s open from unmounting: it stays open, with its payload',
    steps: [
      click('first'),
      set('first gone', { first: false }),
      click('second'),
    ],
    premise: (base) => {
      expect(at(base, 'first gone')).toMatchObject({
        popup: { open: true, payload: 'first payload' },
        isOpen: true,
        first: 'unmounted',
      })
      expect(at(base, 'second clicked')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        second: OPEN,
      })
    },
  },
  {
    name: 'a trigger with the handle inside its own root opens it there, and moves it to a detached one',
    scene: { insideOwn: true },
    steps: [click('own'), click('first'), click('first')],
    premise: (base) => {
      expect(at(base, 'own clicked')).toMatchObject({
        popup: { open: true, payload: 'own payload' },
      })
      expect(at(base, 'first clicked')).toMatchObject({
        popup: { open: true, payload: 'first payload', under: 'first' },
        first: OPEN,
      })
      expect(base.samples.at(-1)?.[1].popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'popup: true trigger-press own',
        'popup: true trigger-press first',
        'popup: false trigger-press first',
      ])
    },
  },
  {
    name: 'the consumer canceling a move to another trigger keeps it where it is',
    scene: { cancelSecond: true },
    steps: [click('first'), click('second')],
    premise: (base) => {
      expect(at(base, 'second clicked')).toMatchObject({
        popup: { open: true, payload: 'first payload', under: 'first' },
        first: OPEN,
        second: CLOSED,
      })
      expect(base.changes).toEqual([
        'popup: true trigger-press first',
        'popup: true trigger-press second',
      ])
    },
  },
  {
    name: 'a disabled detached trigger opens nothing, and moves nothing',
    scene: { disabledSecond: true },
    steps: [
      // Through its `disabled`, as a press on it would
      [
        'second clicked',
        () => userEvent.click(triggerOf('second') as Element, { force: true }),
      ],
      click('first'),
      [
        'second clicked again',
        () => userEvent.click(triggerOf('second') as Element, { force: true }),
      ],
    ],
    premise: (base) => {
      expect(at(base, 'second clicked').popup).toBe('unmounted')
      expect(base.samples.at(-1)?.[1]).toMatchObject({
        popup: { open: true, payload: 'first payload', under: 'first' },
        first: OPEN,
      })
      expect(base.changes).toEqual(['popup: true trigger-press first'])
    },
  },
  {
    name: 'a press on the trigger inside its own root while it’s open from a detached one moves it there',
    scene: { insideOwn: true },
    steps: [click('first'), click('own')],
    premise: (base) => {
      expect(at(base, 'own clicked')).toMatchObject({
        popup: { open: true, payload: 'own payload' },
        first: CLOSED,
        focus: 'own',
      })
      expect(base.changes).toEqual([
        'popup: true trigger-press first',
        'popup: true trigger-press own',
      ])
    },
  },
  {
    name: 'opened by a hover on one trigger, a press on another detached one moves it there',
    scene: { hoverFirst: true },
    steps: [
      ['first hovered', () => userEvent.hover(triggerOf('first') as Element)],
      click('second'),
    ],
    premise: (base) => {
      expect(at(base, 'first hovered')).toMatchObject({
        popup: { open: true, payload: 'first payload', under: 'first' },
        first: OPEN,
      })
      expect(at(base, 'second clicked')).toMatchObject({
        popup: { open: true, payload: 'second payload', under: 'second' },
        first: CLOSED,
        second: OPEN,
      })
      expect(base.changes).toEqual([
        'popup: true trigger-hover first',
        'popup: true trigger-press second',
      ])
    },
    // The menu's List takes focus on a hover's open (UI-775)
    menuOwn: [['first hovered', { focus: 'popup inside' }]],
  },
  {
    name: 'opened by a hover on a detached trigger, a press on the trigger inside its own root moves it there',
    scene: { hoverFirst: true, insideOwn: true },
    steps: [
      ['first hovered', () => userEvent.hover(triggerOf('first') as Element)],
      click('own'),
    ],
    premise: (base) => {
      expect(at(base, 'own clicked')).toMatchObject({
        popup: { open: true, payload: 'own payload' },
        first: CLOSED,
      })
      expect(base.changes).toEqual([
        'popup: true trigger-hover first',
        'popup: true trigger-press own',
      ])
    },
    menuOwn: [['first hovered', { focus: 'popup inside' }]],
  },
  {
    name: 'a press on another detached trigger released off it, then Tab out of its end: it closes as the focus leaves (`focus-out`)',
    steps: [
      click('first'),
      [
        'second pressed and released off it',
        () => {
          // A press that fires no click: down on the trigger, up elsewhere
          const press = {
            pointerType: 'mouse',
            bubbles: true,
            cancelable: true,
            isPrimary: true,
            button: 0,
            pointerId: 1,
          }
          triggerOf('second')?.dispatchEvent(
            new PointerEvent('pointerdown', press),
          )
          document.body.dispatchEvent(new PointerEvent('pointerup', press))
        },
      ],
      press('Tab', '{Tab}'),
    ],
    premise: (base) => {
      expect(at(base, 'second pressed and released off it')).toMatchObject({
        popup: { open: true, payload: 'first payload' },
        first: OPEN,
      })
      expect(at(base, 'Tab').popup).toBe('unmounted')
      // The guard has no id
      expect(base.changes).toEqual([
        'popup: true trigger-press first',
        'popup: false focus-out ',
      ])
    },
    // The menu's own Tab handling (its List's) closes it, from no trigger
    menuOwnChanges: [
      'popup: true trigger-press first',
      'popup: false focus-out -',
    ],
  },
]

/** `base`, with the fields `script` says are the menu's own as ours has them. */
function withMenuOwn(base: Result, script: Script): Result {
  const own = new Map(script.menuOwn ?? [])
  return {
    ...base,
    samples: base.samples.map(([name, sample]) => [
      name,
      { ...sample, ...own.get(name) },
    ]),
    changes: script.menuOwnChanges ?? base.changes,
  }
}

describe('DropdownMenu’s handle and detached triggers against Base UI’s popover’s', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      // Base UI warns of a handle called with no root attached; so do we
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        const base = await run(Base, script)
        script.premise(base)
        expect(await run(Ours, script)).toEqual(withMenuOwn(base, script))
      } finally {
        warn.mockRestore()
      }
    })
  }
})
