import { Popover } from '@base-ui/react/popover'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../../test/browser.js'
import { createOverlayHandle } from './overlay-handle.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot } from './overlay-root.js'
import { OverlayTrigger } from './overlay-trigger.js'

// ============================================================================
// A popover's handle and its detached triggers (UI-783) against Base UI's
// `Popover.createHandle()`: triggers rendered outside the root's React tree
// (siblings of it), the handle's `open`, `close` and `isOpen`, a root
// mounting after its triggers, and two roots on one handle. The same page,
// the same script; Base UI's premise is asserted first, then ours must
// match it whole.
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
}

/** What a script sets on the page as it runs. */
interface PageState {
  root: boolean
  /** A second root on the same handle. */
  secondRoot: boolean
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
  (root: string) =>
  (open: boolean, details: { reason: string; trigger?: Element }) => {
    changes.push(
      `${root}: ${open} ${details.reason} ${details.trigger?.id ?? '-'}`,
    )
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

const content = (root: string, payload: unknown) => (
  <>
    <span data-testid={`${root}-payload`}>{String(payload ?? 'none')}</span>
    <button type="button">{`${root} inside`}</button>
  </>
)

const triggerProps = (scene: Scene, id: string) => ({
  id,
  payload: `${id} payload`,
  ...(scene.hover ? { openOnHover: true, delay: 0 } : {}),
  children: id,
})

function Base(props: { scene: Scene }) {
  const { scene } = props
  const page = usePage(scene)
  const [own] = React.useState(() => Popover.createHandle<string>())
  handle = own
  useOpenOnMount(scene, own)
  const root = (name: string) => (
    <Popover.Root handle={own} onOpenChange={onOpenChange(name)}>
      {({ payload }) => (
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid={name}>
              {content(name, payload)}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      )}
    </Popover.Root>
  )
  return (
    <div style={{ display: 'flex', gap: 120, padding: '100px 20px' }}>
      <button type="button" id="before">
        before
      </button>
      {scene.rootFirst && page.root && root('popup')}
      <Popover.Trigger handle={own} {...triggerProps(scene, 'first')} />
      <Popover.Trigger handle={own} {...triggerProps(scene, 'second')} />
      <button type="button" id="after">
        after
      </button>
      {!scene.rootFirst && page.root && root('popup')}
      {page.secondRoot && root('popup-b')}
      {scene.insideOther && (
        <Popover.Root>
          <Popover.Trigger handle={own} {...triggerProps(scene, 'third')} />
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup-c">other</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  )
}

function Ours(props: { scene: Scene }) {
  const { scene } = props
  const page = usePage(scene)
  const [own] = React.useState(() => createOverlayHandle<string>())
  handle = own
  useOpenOnMount(scene, own)
  const root = (name: string) => (
    <OverlayRoot handle={own} onOpenChange={onOpenChange(name)}>
      {({ payload }) => (
        <OverlayPortal>
          <OverlayPositioner>
            <OverlayPopup data-testid={name}>
              {content(name, payload)}
            </OverlayPopup>
          </OverlayPositioner>
        </OverlayPortal>
      )}
    </OverlayRoot>
  )
  return (
    <div style={{ display: 'flex', gap: 120, padding: '100px 20px' }}>
      <button type="button" id="before">
        before
      </button>
      {scene.rootFirst && page.root && root('popup')}
      <OverlayTrigger handle={own} {...triggerProps(scene, 'first')} />
      <OverlayTrigger handle={own} {...triggerProps(scene, 'second')} />
      <button type="button" id="after">
        after
      </button>
      {!scene.rootFirst && page.root && root('popup')}
      {page.secondRoot && root('popup-b')}
      {scene.insideOther && (
        <OverlayRoot>
          <OverlayTrigger handle={own} {...triggerProps(scene, 'third')} />
          <OverlayPortal>
            <OverlayPositioner>
              <OverlayPopup data-testid="popup-c">other</OverlayPopup>
            </OverlayPositioner>
          </OverlayPortal>
        </OverlayRoot>
      )}
    </div>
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
  const element = triggerOf(id) as HTMLElement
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
]

describe('our handle and detached triggers against Base UI’s', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      // Base UI warns of a handle called with no root attached; so do we
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        const base = await run(Base, script)
        script.premise(base)
        expect(await run(Ours, script)).toEqual(base)
      } finally {
        warn.mockRestore()
      }
    })
  }
})
