import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  type AsyncLoaderResult,
  DropdownMenu,
  type LoaderComponentProps,
  type NodeDef,
  type SubmenuRenderParams,
  type SubpageContentRenderParams,
} from '../../../../dropdown-menu/index.js'

// A differential over random trees with `getNodes` on branches that hold
// subpages and loaders (eager, lazy and parent-open), through content
// re-supplied with new def objects: a full rebuild, a rebuild of the top
// level only (the same defs below), and a rebuild of one path (a branch, its
// ancestors and what's under it; everything else the same defs), while a
// nested page is open, while a submenu is open, and while loaders are
// mounted (UI-855, review round 1 of 716169cf).
//
// Plain arrays are the reference. A `getNodes` branch registers what's under
// it once it's read, so the runs are compared from the step where a deep
// search has read every branch: from then on, every step shows the same
// rows (the open page, deep-search results and their order), the same pages
// and loaders mounted, and each mounted as many times. (That search's own
// rows are left out: the loaders it starts stream theirs in after it.) `getNodes` is never
// called as the menu opens, and at most once per def object.

afterEach(cleanup)

function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const WORDS = ['alpha', 'beta', 'gamma', 'delta', 'kappa', 'sigma', 'omega']

type LoadMode = 'eager' | 'lazy' | 'parent-open'

interface Spec {
  kind: 'item' | 'group' | 'submenu' | 'subpage'
  id: string
  label: string
  children: Spec[]
  parent: Spec | null
  async: { rows: Spec[]; mode: LoadMode } | null
}

function generate(seed: number): Spec[] {
  const next = random(seed)
  let count = 0
  const pick = <T,>(list: readonly T[]) =>
    list[Math.floor(next() * list.length)]!
  const leaf = (parent: Spec | null): Spec => {
    count += 1
    return {
      kind: 'item',
      id: `n${count}`,
      label: `${pick(WORDS)} ${count}`,
      children: [],
      parent,
      async: null,
    }
  }
  const level = (
    depth: number,
    parent: Spec | null,
    inGroup: boolean,
  ): Spec[] => {
    const size = 1 + Math.floor(next() * (depth === 0 ? 5 : 4))
    const specs: Spec[] = []
    for (let index = 0; index < size && count < 44; index += 1) {
      const roll = next()
      if (depth >= 3 || roll < 0.4) {
        specs.push(leaf(parent))
        continue
      }
      count += 1
      const spec: Spec = {
        kind:
          roll < 0.5 && !inGroup
            ? 'group'
            : roll < 0.72
              ? 'submenu'
              : 'subpage',
        id: `n${count}`,
        label: `${pick(WORDS)} ${count}`,
        children: [],
        parent,
        async: null,
      }
      spec.children = level(depth + 1, spec, spec.kind === 'group' || inGroup)
      if (spec.kind !== 'group' && next() < 0.35) {
        spec.async = {
          rows: Array.from({ length: 1 + Math.floor(next() * 2) }, () =>
            leaf(spec),
          ),
          mode: pick(['eager', 'lazy', 'parent-open'] as const),
        }
      }
      specs.push(spec)
    }
    return specs
  }
  return level(0, null, false)
}

const branches = (specs: Spec[]): Spec[] =>
  specs.flatMap((spec) => [
    ...(spec.kind === 'submenu' || spec.kind === 'subpage' ? [spec] : []),
    ...branches(spec.children),
  ])

let log: string[] = []

function Logged({
  name,
  children,
}: {
  name: string
  children: React.ReactNode
}) {
  React.useEffect(() => {
    log.push(`${name} mount`)
    return () => {
      log.push(`${name} unmount`)
    }
  }, [name])
  return <>{children}</>
}

function ListItems() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return <>{nodes.map(renderNode)}</>
}

function Body({
  params,
  input,
}: {
  params: { nodes: SubmenuRenderParams['nodes'] }
  input: string
}) {
  return (
    <DropdownMenu.Surface content={params.nodes}>
      <DropdownMenu.Input data-testid={`input-${input}`} />
      <DropdownMenu.List>
        <ListItems />
      </DropdownMenu.List>
    </DropdownMenu.Surface>
  )
}

const success = (data: NodeDef[]): AsyncLoaderResult<NodeDef[]> => ({
  data,
  source: 'vanilla',
  error: null,
  status: 'success',
  fetchStatus: 'idle',
  loadingPhase: 'none',
  isLoading: false,
  isFetching: false,
  isInitialLoading: false,
  isRefetching: false,
  isPending: false,
  isSuccess: true,
  isError: false,
  isPaused: false,
  hasData: true,
  hasFetched: true,
})

const crumbs = (context: { breadcrumbs: { value?: string }[] }) =>
  context.breadcrumbs.map((crumb) => crumb.value).join('>')

type Variant = 'plain' | 'getNodes' | 'mixed'

/**
 * Builds defs for one run. A spec's def is made again when `fresh` says so
 * (or the first time); otherwise the run's earlier def object is reused, with
 * the children it was made with. `calls` counts each `getNodes` call by def.
 */
function builder(variant: Variant) {
  const defs = new Map<Spec, NodeDef>()
  const loaders = new Map<Spec, React.ComponentType<LoaderComponentProps>>()
  const calls = new Map<NodeDef, number>()
  const lazy = (spec: Spec) =>
    variant === 'getNodes' ||
    (variant === 'mixed' && Number(spec.id.slice(1)) % 2 === 0)

  const loaderFor = (spec: Spec, fresh: (spec: Spec) => boolean) => {
    let Loader = loaders.get(spec)
    if (!Loader) {
      const result = success(spec.async!.rows.map((row) => defOf(row, fresh)))
      const name = `loader ${spec.id}`
      Loader = function TestLoader({ children }: LoaderComponentProps) {
        return <Logged name={name}>{children(result)}</Logged>
      }
      loaders.set(spec, Loader)
    }
    return Loader
  }

  const defOf = (spec: Spec, fresh: (spec: Spec) => boolean): NodeDef => {
    const known = defs.get(spec)
    if (known && !fresh(spec)) return known
    let def: NodeDef
    if (spec.kind === 'item') {
      def = {
        kind: 'item',
        id: spec.id,
        value: spec.label,
        render: ({ props, context }) => (
          <DropdownMenu.Item {...props} data-rid={props.id}>
            {`${crumbs(context)}|${spec.label}`}
          </DropdownMenu.Item>
        ),
      }
    } else if (spec.kind === 'group') {
      def = {
        kind: 'group',
        id: spec.id,
        label: spec.label,
        nodes: spec.children.map((child) => defOf(child, fresh)),
      }
    } else {
      const asyncNodes = spec.async
        ? spec.async.mode === 'parent-open'
          ? {
              type: 'query' as const,
              Loader: loaderFor(spec, fresh),
              initialQueryBehavior: {
                value: '',
                loadWhen: 'parent-open' as const,
              },
            }
          : {
              type: 'static' as const,
              Loader: loaderFor(spec, fresh),
              loadStrategy: spec.async.mode,
            }
        : undefined
      const base = {
        id: spec.id,
        value: spec.label,
        ...(asyncNodes ? { asyncNodes } : {}),
      }
      def =
        spec.kind === 'submenu'
          ? ({
              kind: 'submenu',
              ...base,
              render: (params: SubmenuRenderParams) => (
                <DropdownMenu.Submenu>
                  <DropdownMenu.SubmenuTrigger
                    {...params.props}
                    data-rid={params.props.id}
                  >
                    {`${crumbs(params.context)}|${spec.label}`}
                  </DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Positioner>
                      <DropdownMenu.Popup>
                        <Body params={params} input={params.props.id} />
                      </DropdownMenu.Popup>
                    </DropdownMenu.Positioner>
                  </DropdownMenu.Portal>
                </DropdownMenu.Submenu>
              ),
            } as NodeDef)
          : ({
              kind: 'subpage',
              ...base,
              renderTrigger: ({ props, context }) => (
                <DropdownMenu.SubpageTrigger {...props} data-rid={props.id}>
                  {`${crumbs(context)}|${spec.label}`}
                </DropdownMenu.SubpageTrigger>
              ),
              renderContent: (params: SubpageContentRenderParams) => (
                <Logged name={`page ${params.pageId}`}>
                  <DropdownMenu.Subpage pageId={params.pageId}>
                    <Body params={params} input={params.pageId} />
                  </DropdownMenu.Subpage>
                </Logged>
              ),
            } as NodeDef)
      const children = spec.children.map((child) => defOf(child, fresh))
      if (lazy(spec)) {
        const self = def
        ;(def as { getNodes: () => NodeDef[] }).getNodes = () => {
          calls.set(self, (calls.get(self) ?? 0) + 1)
          return children
        }
      } else {
        ;(def as { nodes: NodeDef[] }).nodes = children
      }
    }
    defs.set(spec, def)
    return def
  }

  return {
    calls,
    build: (specs: Spec[], fresh: (spec: Spec) => boolean) =>
      specs.map((spec) => defOf(spec, fresh)),
  }
}

let setContent: (content: NodeDef[]) => void = () => {}
let setOpen: (open: boolean) => void = () => {}

function Menu({ initial }: { initial: NodeDef[] }) {
  const [content, set] = React.useState(initial)
  const [open, setOpenState] = React.useState(true)
  setContent = set
  setOpen = setOpenState
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpenState}>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface content={content}>
              <DropdownMenu.Input data-testid="input-root" />
              <DropdownMenu.List>
                <ListItems />
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const rows = () =>
  [...document.querySelectorAll<HTMLElement>('[data-rid]')].map(
    (row) => `${row.dataset.rid} ${row.textContent}`,
  )

interface Step {
  step: string
  rows: string[]
  mounted: string[]
  mounts: Record<string, number>
}

/** One run of the scenario; returns each step from the first full read on. */
async function scenario(specs: Spec[], variant: Variant, seed: number) {
  const next = random(seed * 7919 + 3)
  const { calls, build } = builder(variant)
  const mounts: Record<string, number> = {}
  const mounted = new Set<string>()
  const settle = () => {
    for (const entry of log) {
      const name = entry.replace(/ (un)?mount$/, '')
      if (entry.endsWith(' unmount')) mounted.delete(name)
      else {
        mounted.add(name)
        mounts[name] = (mounts[name] ?? 0) + 1
      }
    }
    log = []
  }
  const steps: Step[] = []
  const record = async (step: string, compareRows = true) => {
    await act(async () => {})
    settle()
    steps.push({
      step,
      // The loaders under a branch start as it's read, so their rows join a
      // deep search that reads it after the rows plain arrays had loaded.
      rows: compareRows ? rows() : [],
      mounted: [...mounted].sort(),
      mounts: { ...mounts },
    })
  }
  const act0 = async (run: () => void) => {
    await act(async () => {
      run()
    })
  }
  const search = (testId: string, query: string) =>
    act0(() => {
      fireEvent.change(screen.getByTestId(testId), {
        target: { value: query },
      })
    })
  const click = (id: string) =>
    act0(() => {
      const element = document.querySelector(`[data-rid="${id}"]`)
      if (element) fireEvent.click(element)
    })

  const all = branches(specs)
  const top = (kind: Spec['kind']) =>
    specs
      .flatMap((spec) => (spec.kind === 'group' ? spec.children : [spec]))
      .find((spec) => spec.kind === kind)
  const nested = (spec: Spec | undefined) =>
    spec?.children
      .flatMap((child) => (child.kind === 'group' ? child.children : [child]))
      .find((child) => child.kind === 'subpage')
  const fullPath = (spec: Spec): string => {
    const ids: string[] = []
    for (let s: Spec | null = spec; s; s = s.parent) {
      if (s.kind !== 'group') ids.unshift(s.id)
    }
    return ids.join('/')
  }
  const rebuild = async (name: string, fresh: (spec: Spec) => boolean) => {
    await act0(() => setContent(build(specs, fresh)))
    await record(name)
  }
  const pathRebuild = async (name: string) => {
    const target = all[Math.floor(next() * all.length)]
    if (!target) return
    const onPath = new Set<Spec>()
    for (let s: Spec | null = target; s; s = s.parent) onPath.add(s)
    const under = (spec: Spec): boolean => {
      for (let s: Spec | null = spec; s; s = s.parent) {
        if (s === target) return true
      }
      return false
    }
    await rebuild(
      `${name} (path to ${target.id})`,
      (spec) => onPath.has(spec) || under(spec),
    )
  }
  const rebuildAll = async (name: string) => {
    await rebuild(`${name}: full`, () => true)
    await rebuild(`${name}: top level only`, (spec) => spec.parent === null)
    await pathRebuild(name)
  }

  log = []
  render(<Menu initial={build(specs, () => true)} />)
  await act(async () => {})
  // Re-supplied before anything is read: still nothing is called.
  await act0(() => setContent(build(specs, () => true)))
  await act0(() => setContent(build(specs, (spec) => spec.parent === null)))
  const target = all[Math.floor(next() * all.length)]
  await act0(() =>
    setContent(
      build(specs, (spec) => {
        for (let s: Spec | null = spec; s; s = s.parent) {
          if (s === target) return true
        }
        return false
      }),
    ),
  )
  await act(async () => {})
  settle()
  const callsOnOpen = [...calls.values()].reduce((sum, n) => sum + n, 0)

  // Every label has an "a": a deep search walks into every branch.
  await search('input-root', 'a')
  await record('deep search reads every branch', false)
  await search('input-root', '')
  await record('clear')

  await rebuildAll('at the root')

  // A page, and a page in it, open while content is re-supplied.
  const page = top('subpage')
  if (page) {
    await click(page.id)
    const inner = nested(page)
    if (inner) await click(fullPath(inner))
    await record('pages pushed')
    await rebuildAll('a page open')
    await act0(() => setOpen(false))
    await record('closed')
    await act0(() => setOpen(true))
    await record('opened again')
  }

  // A submenu open while content is re-supplied.
  const sub = top('submenu')
  if (sub) {
    await click(sub.id)
    await record('submenu opened')
    await rebuildAll('a submenu open')
  }

  await search('input-root', 'a')
  await record('deep search again')
  await search('input-root', '')
  await record('clear again')

  return { steps, calls, callsOnOpen }
}

const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]

describe('`getNodes` branches over pages and loaders, through re-supplied content', () => {
  it.each(
    SEEDS,
  )('seed %i: `getNodes` on every branch shows what plain arrays show', async (seed) => {
    const specs = generate(seed)
    const plain = await scenario(specs, 'plain', seed)
    cleanup()
    const lazy = await scenario(specs, 'getNodes', seed)
    expect(lazy.callsOnOpen).toBe(0)
    for (const count of lazy.calls.values()) expect(count).toBe(1)
    expect(lazy.steps).toEqual(plain.steps)
  })

  it.each(
    SEEDS,
  )('seed %i: `getNodes` on every other branch shows the same', async (seed) => {
    const specs = generate(seed)
    const plain = await scenario(specs, 'plain', seed)
    cleanup()
    const mixed = await scenario(specs, 'mixed', seed)
    expect(mixed.callsOnOpen).toBe(0)
    for (const count of mixed.calls.values()) expect(count).toBe(1)
    expect(mixed.steps).toEqual(plain.steps)
  })
})
