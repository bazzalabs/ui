import { act, cleanup, fireEvent, render } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import { useMenuEnclosingSurface } from '../../../popup-menu/contexts/surface-tier-context.js'
import { CheckboxSelectionStore } from '../../../popup-menu/store/CheckboxSelectionStore.js'
import { ListboxStore } from '../../store/ListboxStore.js'
import * as base from './base-use-listbox-item.js'

// ============================================================================
// A row's value inferred from its text, against the base code's
// (`base-use-listbox-item.ts`, the hook as it was at 9bc01f62): random,
// seeded sequences of changes to a row (its children, its label, a `render`
// that adds text or drops the ref, `disabled`, `keywords`, `onSelect`, a
// search that hides it, a parent's render, a second row with the same text)
// run on both, and after each change settles they must agree: what's
// registered, what a click and Enter select, whether hovering highlights,
// what a search for its text finds, the highlighted row, and the checkbox
// selection's rows, with no exception. And in every commit, a row registers
// only a text its element shows in that step, or the id it had (the base
// code keeps a value its row no longer shows). It runs 20 sequences;
// `DIFF_SEQUENCES=240` runs more (seeds 1 to n), and `DIFF_SEED=<n>` runs
// one.
// ============================================================================

const useBase = { current: false }

vi.mock('../use-listbox-item.js', async (importOriginal) => {
  const own = await importOriginal<typeof import('../use-listbox-item.js')>()
  return {
    ...own,
    useListboxItem: (params: Parameters<typeof own.useListboxItem>[0]) => {
      if (!useBase.current) return own.useListboxItem(params)
      return base.useListboxItem(params)
    },
  }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** A seeded random source (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const LABELS = ['One', 'Two', 'Three'] as const
const SEARCHES = ['', 'zeta', 'o', 't'] as const

interface Scene {
  kind: 'item' | 'checkbox'
  element: boolean
  label: string
  render: 'none' | 'adds' | 'drops'
  disabled: boolean
  keywords: 'none' | 'k1' | 'k2'
  onSelect: 'none' | 'stable' | 'inline'
  search: string
  tick: number
  other: string
}

const OPS = [
  'children',
  'label',
  'render',
  'disabled',
  'keywords',
  'onSelect',
  'search',
  'parent',
  'other',
] as const
type Op = (typeof OPS)[number]

function pick<T>(next: () => number, values: readonly T[]): T {
  return values[Math.floor(next() * values.length)] as T
}

function change(scene: Scene, op: Op, next: () => number): Scene {
  switch (op) {
    case 'children':
      return { ...scene, element: !scene.element }
    case 'label':
      return { ...scene, label: pick(next, LABELS) }
    case 'render':
      return {
        ...scene,
        render: pick(next, ['none', 'adds', 'drops'] as const),
      }
    case 'disabled':
      return { ...scene, disabled: !scene.disabled }
    case 'keywords':
      return { ...scene, keywords: pick(next, ['none', 'k1', 'k2'] as const) }
    case 'onSelect':
      return {
        ...scene,
        onSelect: pick(next, ['none', 'stable', 'inline'] as const),
      }
    case 'search':
      return { ...scene, search: pick(next, SEARCHES) }
    case 'parent':
      return { ...scene, tick: scene.tick + 1 }
    case 'other':
      return { ...scene, other: pick(next, LABELS) }
  }
}

const adds = (props: React.ComponentProps<'div'>) => (
  <div {...props}>X {props.children}</div>
)
const drops = ({ ref: _ref, ...props }: React.ComponentProps<'div'>) => (
  <div {...props} />
)

interface Harness {
  calls: string[]
  store: ListboxStore | null
  setScene: (scene: Scene) => void
  stableSelect: () => void
}

function StoreProbe({ harness }: { harness: Harness }) {
  harness.store = useMenuEnclosingSurface().store
  return null
}

function Menu({ harness, initial }: { harness: Harness; initial: Scene }) {
  const [scene, setScene] = React.useState(initial)
  harness.setScene = setScene
  const children = scene.element ? <span>{scene.label}</span> : scene.label
  const keywords =
    scene.keywords === 'none' ? ['mark-a'] : [scene.keywords, 'mark-a']
  const onSelect =
    scene.onSelect === 'stable'
      ? harness.stableSelect
      : scene.onSelect === 'inline'
        ? () => harness.calls.push(`a:${scene.label}@${scene.tick}`)
        : undefined
  const render =
    scene.render === 'adds'
      ? adds
      : scene.render === 'drops'
        ? drops
        : undefined
  const shared = {
    'data-testid': 'a',
    keywords,
    disabled: scene.disabled,
    closeOnClick: false,
    render,
  }
  return (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface search={scene.search}>
              <StoreProbe harness={harness} />
              <DropdownMenu.Input data-testid="input" />
              <DropdownMenu.List data-testid="list">
                {scene.kind === 'checkbox' ? (
                  <DropdownMenu.CheckboxItem
                    {...shared}
                    onSelect={onSelect}
                    onCheckedChange={(checked) =>
                      harness.calls.push(`checked:${checked}`)
                    }
                  >
                    {children}
                  </DropdownMenu.CheckboxItem>
                ) : (
                  <DropdownMenu.Item {...shared} onSelect={onSelect}>
                    {children}
                  </DropdownMenu.Item>
                )}
                <DropdownMenu.Item
                  data-testid="b"
                  keywords={['mark-b']}
                  closeOnClick={false}
                  onSelect={() => harness.calls.push('b')}
                >
                  {scene.other}
                </DropdownMenu.Item>
                <DropdownMenu.Item closeOnClick={false}>Zeta</DropdownMenu.Item>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const settle = async () => {
  for (let i = 0; i < 2; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
}

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const textOf = (element: HTMLElement | null) =>
  element?.textContent?.trim() ?? null
const rowTexts = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '[role="menuitem"], [role="menuitemcheckbox"], [role="option"]',
    ),
  ].map((row) => row.textContent?.trim())

interface Observation {
  /** The row's text and the second row's, as shown (`null` while hidden). */
  aText: string | null
  bText: string | null
  ids: string[]
  /** The store's highlighted row, as the change settled. */
  highlighted: string | null
  checkbox: string[]
  visible: (string | undefined)[]
  /** Each marked row's registered id (`mark-a`, `mark-b`), live. */
  a: string[]
  b: string[]
  probe?: {
    hover: boolean
    calls: string[]
    found: (string | undefined)[]
  }
}

interface Run {
  steps: Observation[]
  /** Registrations of an id its row hadn't shown (it should never). */
  wrong: string[]
}

let pointer = 0

/** Runs `ops` on one implementation, observing after each step. */
async function run(
  initial: Scene,
  ops: Op[],
  seed: number,
  baseCode: boolean,
): Promise<Run> {
  useBase.current = baseCode
  const harness: Harness = {
    calls: [],
    store: null,
    setScene: () => {},
    stableSelect: () => {},
  }
  harness.stableSelect = () => harness.calls.push('a:stable')
  // Live registrations, by the row their keywords mark
  const live = { a: new Map<string, number>(), b: new Map<string, number>() }
  const checkbox = new Map<string, number>()
  const shown = { a: new Set<string>(), b: new Set<string>() }
  const wrong: string[] = []
  const steps: Observation[] = []
  const add = (map: Map<string, number>, id: string, by: number) =>
    map.set(id, (map.get(id) ?? 0) + by)
  // Every text a row's element showed, even for a commit React replaced in
  // the same task (a row re-read and hidden at once): its mutations, taken
  // synchronously as each registration runs
  const record = (node: Node | null) => {
    const element =
      node instanceof Element ? node : (node?.parentElement ?? null)
    if (!element) return
    const marked = [
      element.closest<HTMLElement>('[data-testid="a"], [data-testid="b"]'),
      ...element.querySelectorAll<HTMLElement>(
        '[data-testid="a"], [data-testid="b"]',
      ),
    ]
    for (const row of marked) {
      const id = row?.dataset.testid
      const text = textOf(row ?? null)
      if ((id === 'a' || id === 'b') && text !== null) shown[id].add(text)
    }
  }
  const take = (records: MutationRecord[]) => {
    for (const entry of records) {
      record(entry.target)
      for (const node of entry.addedNodes) record(node)
      for (const node of entry.removedNodes) record(node)
    }
  }
  const observer = new MutationObserver(take)
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
  })
  const note = () => {
    take(observer.takeRecords())
    for (const row of ['a', 'b'] as const) {
      const text = textOf(byTestId(row))
      if (text !== null) shown[row].add(text)
    }
  }
  const registerItem = ListboxStore.prototype.registerItem
  vi.spyOn(ListboxStore.prototype, 'registerItem').mockImplementation(function (
    this: ListboxStore,
    id,
    registration,
  ) {
    const row = registration.keywords?.includes('mark-a')
      ? 'a'
      : registration.keywords?.includes('mark-b')
        ? 'b'
        : null
    if (row) {
      note()
      if (id !== '' && !shown[row].has(id)) wrong.push(`${row}:${id}`)
      add(live[row], id, 1)
    }
    const unregister = registerItem.call(this, id, registration)
    return () => {
      if (row) add(live[row], id, -1)
      unregister()
    }
  })
  const registerRow = CheckboxSelectionStore.prototype.registerRow
  vi.spyOn(CheckboxSelectionStore.prototype, 'registerRow').mockImplementation(
    function (this: CheckboxSelectionStore, registration) {
      note()
      if (registration.id !== '' && !shown.a.has(registration.id)) {
        wrong.push(`checkbox:${registration.id}`)
      }
      add(checkbox, registration.id, 1)
      const unregister = registerRow.call(this, registration)
      return () => {
        add(checkbox, registration.id, -1)
        unregister()
      }
    },
  )
  const ids = (map: Map<string, number>) =>
    [...map]
      .filter(([, count]) => count > 0)
      .map(([id]) => id)
      .sort()

  render(<Menu harness={harness} initial={initial} />)
  await settle()
  let scene = initial
  const next = random(seed * 7919)
  for (const op of ops) {
    scene = change(scene, op, next)
    // What a row may register in this step: a text its element shows during
    // it, or the id it had registered (a value it keeps while it can't read
    // its element)
    note()
    for (const row of ['a', 'b'] as const) {
      shown[row] = new Set(ids(live[row]))
    }
    shown.a = new Set([...shown.a, ...ids(checkbox)])
    await act(async () => harness.setScene(scene))
    await settle()
    note()
    const observation: Observation = {
      aText: textOf(byTestId('a')),
      bText: textOf(byTestId('b')),
      ids: [...(harness.store?.context.items.keys() ?? [])].sort(),
      highlighted: harness.store?.state.highlightedId ?? null,
      checkbox: ids(checkbox),
      visible: rowTexts(),
      a: ids(live.a),
      b: ids(live.b),
    }
    const row = byTestId('a')
    if (row) {
      // Hover it, click it, press Enter on it, then search for its text
      harness.calls.length = 0
      pointer += 2
      act(() => {
        fireEvent.pointerMove(row, { clientX: pointer, clientY: pointer })
      })
      act(() => {
        fireEvent.pointerMove(row, { clientX: pointer + 1, clientY: pointer })
      })
      await settle()
      const hover = row.hasAttribute('data-highlighted')
      fireEvent.click(row)
      await settle()
      const input = byTestId('input')
      if (input) fireEvent.keyDown(input, { key: 'Enter' })
      await settle()
      const calls = [...harness.calls]
      const query = (textOf(row) ?? '').toLowerCase()
      await act(async () => harness.setScene({ ...scene, search: query }))
      await settle()
      const found = rowTexts()
      await act(async () => harness.setScene(scene))
      await settle()
      observation.probe = { hover, calls, found }
    }
    steps.push(observation)
  }
  observer.disconnect()
  cleanup()
  vi.restoreAllMocks()
  return { steps, wrong }
}

const SEQUENCES = Number(process.env.DIFF_SEQUENCES ?? 20)
const STEPS = 8

describe('a row’s inferred value, against the base code', () => {
  it(`agrees over ${SEQUENCES} random sequences of ${STEPS} changes`, async () => {
    const failures: string[] = []
    const only = Number(process.env.DIFF_SEED ?? 0)
    for (let seed = only || 1; seed <= (only || SEQUENCES); seed++) {
      const next = random(seed)
      const initial: Scene = {
        kind: next() < 0.3 ? 'checkbox' : 'item',
        element: next() < 0.3,
        label: pick(next, LABELS),
        render: 'none',
        disabled: false,
        keywords: 'none',
        onSelect: 'stable',
        search: '',
        tick: 0,
        other: pick(next, LABELS),
      }
      const ops = Array.from({ length: STEPS }, () => pick(next, OPS))
      const theirs = await run(initial, ops, seed, true)
      const ours = await run(initial, ops, seed, false)
      if (ours.wrong.length > 0) {
        failures.push(
          `seed ${seed}: registered ids no row had shown: ${ours.wrong.join(', ')} (ops ${ops.join(',')})`,
        )
        continue
      }
      for (const [index, step] of ours.steps.entries()) {
        const reference = theirs.steps[index] as Observation
        const where = `seed ${seed} step ${index + 1} (${ops.slice(0, index + 1).join(',')})`
        const mine = JSON.stringify(step)
        const theirsAt = JSON.stringify(reference)
        if (mine !== theirsAt) {
          failures.push(`${where}: base ${theirsAt} | ours ${mine}`)
          break
        }
      }
      if (failures.length >= 40) break
    }
    expect(failures).toEqual([])
  }, 600_000)
})
