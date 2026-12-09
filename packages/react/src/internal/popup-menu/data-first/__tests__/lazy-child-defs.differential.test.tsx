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

// A differential characterization of resolution over random trees (UI-855),
// recorded on canary (960c4e6d, and unchanged on f02aba2b) before branches
// could build their child defs with `getNodes`. With plain arrays nothing may
// change: the rows every step shows (Resolved IDs, text, deep-search results
// and their order), the async rows, and when each page's `renderContent`
// wrapper mounts and unmounts. The same trees with `getNodes` on every branch
// that holds no subpage and no async branch (as Ship's Filter menu's
// submenus) must show the same, whenever `getNodes` is called.

afterEach(cleanup)

/** mulberry32: a small seeded generator, so each tree is the same every run. */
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

interface Spec {
  kind: 'item' | 'group' | 'submenu' | 'subpage' | 'separator'
  id: string
  label: string
  children: Spec[]
  /** Rows a static loader brings, and whether it loads with its parent. */
  async: { rows: Spec[]; eager: boolean } | null
  includeInDeepSearch?: boolean | 'trigger-only'
}

function generate(seed: number): Spec[] {
  const next = random(seed)
  let count = 0
  const pick = <T,>(list: readonly T[]) =>
    list[Math.floor(next() * list.length)]!
  const leaf = (): Spec => {
    count += 1
    return {
      kind: 'item',
      id: `n${count}`,
      label: `${pick(WORDS)} ${count}`,
      children: [],
      async: null,
    }
  }
  const level = (depth: number, inGroup: boolean): Spec[] => {
    const size = 1 + Math.floor(next() * (depth === 0 ? 6 : 4))
    const specs: Spec[] = []
    for (let index = 0; index < size && count < 48; index += 1) {
      const roll = next()
      if (depth >= 3 || roll < 0.45) {
        specs.push(leaf())
        continue
      }
      count += 1
      const id = `n${count}`
      const label = `${pick(WORDS)} ${count}`
      if (roll < 0.52) {
        specs.push({ kind: 'separator', id, label, children: [], async: null })
      } else if (roll < 0.64 && !inGroup) {
        specs.push({
          kind: 'group',
          id,
          label,
          children: level(depth + 1, true),
          async: null,
        })
      } else {
        const kind = roll < 0.84 ? 'submenu' : 'subpage'
        const asyncRoll = next()
        const spec: Spec = {
          kind,
          id,
          label,
          children: level(depth + 1, false),
          async:
            asyncRoll < 0.22
              ? {
                  rows: Array.from(
                    { length: 1 + Math.floor(next() * 3) },
                    leaf,
                  ),
                  eager: next() < 0.5,
                }
              : null,
        }
        const include = next()
        if (include < 0.12) spec.includeInDeepSearch = 'trigger-only'
        else if (include < 0.18) spec.includeInDeepSearch = false
        specs.push(spec)
      }
    }
    return specs
  }
  return level(0, false)
}

/** Whether a branch holds a subpage or an async branch below it. */
const holdsSubpageOrAsync = (spec: Spec): boolean =>
  spec.children.some(
    (child) =>
      child.kind === 'subpage' ||
      child.async !== null ||
      holdsSubpageOrAsync(child),
  )

let log: string[] = []

function Wrapper({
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

/** Reads the branch's `nodes` only once its popup renders. */
function SubmenuBody({ params }: { params: SubmenuRenderParams }) {
  return (
    <DropdownMenu.Surface content={params.nodes}>
      <DropdownMenu.Input data-testid={`input-${params.props.id}`} />
      <DropdownMenu.List>
        <ListItems />
      </DropdownMenu.List>
    </DropdownMenu.Surface>
  )
}

function PageBody({ params }: { params: SubpageContentRenderParams }) {
  return (
    <DropdownMenu.Surface content={params.nodes}>
      <DropdownMenu.Input data-testid={`input-${params.pageId}`} />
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

type Variant = 'plain' | 'getNodes'

/** The defs of `specs`; `reads` counts each `getNodes` call. */
function toDefs(
  specs: readonly Spec[],
  variant: Variant,
  reads: Map<string, number>,
): NodeDef[] {
  return specs.map((spec): NodeDef => {
    switch (spec.kind) {
      case 'item':
        return {
          kind: 'item',
          id: spec.id,
          value: spec.label,
          render: ({ props, context }) => (
            <DropdownMenu.Item {...props} data-rid={props.id}>
              {`${crumbs(context)}|${spec.label}`}
            </DropdownMenu.Item>
          ),
        }
      case 'separator':
        return {
          kind: 'separator',
          id: spec.id,
          render: ({ props }) => (
            <DropdownMenu.Separator {...props} data-rid={spec.id} />
          ),
        }
      case 'group':
        return {
          kind: 'group',
          id: spec.id,
          label: spec.label,
          nodes: toDefs(spec.children, variant, reads),
        }
      default: {
        const base = {
          id: spec.id,
          value: spec.label,
          ...(spec.includeInDeepSearch === undefined
            ? {}
            : { includeInDeepSearch: spec.includeInDeepSearch }),
          ...(spec.async
            ? {
                asyncNodes: {
                  type: 'static' as const,
                  Loader: loaderFor(spec.async.rows, variant, reads),
                  loadStrategy: spec.async.eager
                    ? ('eager' as const)
                    : ('lazy' as const),
                },
              }
            : {}),
        }
        const def =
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
                      {`${crumbs(params.context)}|${spec.label}|${params.context.async?.status ?? '-'}`}
                    </DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Positioner>
                        <DropdownMenu.Popup data-popup={params.props.id}>
                          <SubmenuBody params={params} />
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
                    {`${crumbs(context)}|${spec.label}|${context.async?.status ?? '-'}`}
                  </DropdownMenu.SubpageTrigger>
                ),
                renderContent: (params: SubpageContentRenderParams) => (
                  <Wrapper name={params.pageId}>
                    <DropdownMenu.Subpage pageId={params.pageId}>
                      <PageBody params={params} />
                    </DropdownMenu.Subpage>
                  </Wrapper>
                ),
              } as NodeDef)
        const children = () => toDefs(spec.children, variant, reads)
        if (
          variant === 'getNodes' &&
          !holdsSubpageOrAsync(spec) &&
          !spec.async
        ) {
          // New defs on every call, as an app that builds them would.
          ;(def as { getNodes: () => NodeDef[] }).getNodes = () => {
            reads.set(spec.id, (reads.get(spec.id) ?? 0) + 1)
            return children()
          }
        } else {
          ;(def as { nodes: NodeDef[] }).nodes = children()
        }
        return def
      }
    }
  })
}

const loaders = new Map<string, React.ComponentType<LoaderComponentProps>>()
function loaderFor(rows: Spec[], variant: Variant, reads: Map<string, number>) {
  const key = `${variant}:${rows.map((row) => row.id).join(',')}`
  let Loader = loaders.get(key)
  if (!Loader) {
    const data = toDefs(rows, variant, reads)
    const result = success(data)
    Loader = function StaticLoader({ children }: LoaderComponentProps) {
      return <>{children(result)}</>
    }
    loaders.set(key, Loader)
  }
  return Loader
}

let setMenuOpen: (open: boolean) => void = () => {}
function Menu({ content }: { content: NodeDef[] }) {
  const [open, setOpen] = React.useState(true)
  setMenuOpen = setOpen
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-popup="root">
            <DropdownMenu.Surface content={content}>
              <DropdownMenu.Input data-testid="root-input" />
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

/** Every row the document shows, in document order. */
function rows() {
  return [...document.querySelectorAll<HTMLElement>('[data-rid]')].map(
    (row) =>
      `${row.dataset.rid} ${row.textContent}${row.hasAttribute('data-highlighted') ? ' *' : ''}`,
  )
}

interface Step {
  step: string
  rows: string[]
  log: string[]
}

/** Runs one scenario over `specs`, recording what each step shows. */
function scenario(specs: Spec[], variant: Variant, seed: number) {
  const next = random(seed * 7919)
  const reads = new Map<string, number>()
  const steps: Step[] = []
  log = []
  const record = (step: string) => {
    steps.push({ step, rows: rows(), log })
    log = []
  }
  const content = toDefs(specs, variant, reads)
  const view = render(<Menu content={content} />)
  record('open')

  const labels: string[] = []
  const walk = (list: Spec[]) => {
    for (const spec of list) {
      if (spec.kind !== 'separator') labels.push(spec.label)
      walk(spec.children)
      if (spec.async) walk(spec.async.rows)
    }
  }
  walk(specs)
  const word = labels[Math.floor(next() * labels.length)]!.split(' ')[0]!
  const label = labels[Math.floor(next() * labels.length)]!
  for (const query of [word.slice(0, 2), word, label]) {
    act(() => {
      fireEvent.change(screen.getByTestId('root-input'), {
        target: { value: query },
      })
    })
    record(`search "${query}"`)
  }
  act(() => {
    fireEvent.change(screen.getByTestId('root-input'), {
      target: { value: '' },
    })
  })
  record('clear')

  // Open the first submenu, then the first submenu in it.
  let list = specs
  for (let depth = 0; depth < 2; depth += 1) {
    const submenu = list
      .flatMap((spec) => (spec.kind === 'group' ? spec.children : [spec]))
      .find((spec) => spec.kind === 'submenu')
    if (!submenu) break
    const trigger = document.querySelector(
      `[data-rid$="${depth === 0 ? submenu.id : `/${submenu.id}`}"]`,
    )
    if (!trigger) break
    act(() => {
      fireEvent.click(trigger)
    })
    record(`open submenu ${submenu.id}`)
    list = submenu.children
  }

  act(() => setMenuOpen(false))
  record('close')
  act(() => setMenuOpen(true))
  record('reopen')

  const page = specs
    .flatMap((spec) => (spec.kind === 'group' ? spec.children : [spec]))
    .find((spec) => spec.kind === 'subpage')
  if (page) {
    const trigger = document.querySelector(`[data-rid="${page.id}"]`)
    if (trigger) {
      act(() => {
        fireEvent.click(trigger)
      })
      record(`push page ${page.id}`)
      act(() => {
        fireEvent.change(screen.getByTestId(`input-${page.id}`), {
          target: { value: word },
        })
      })
      record(`search the page "${word}"`)
    }
  }
  act(() => setMenuOpen(false))
  record('close again')
  view.unmount()
  record('unmount')
  return { steps, reads }
}

const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89]

describe('resolution over random trees (recorded on canary)', () => {
  it.each(SEEDS)('seed %i: plain arrays show what canary showed', (seed) => {
    const specs = generate(seed)
    const { steps } = scenario(specs, 'plain', seed)
    expect(steps).toMatchSnapshot()
  })

  it.each(
    SEEDS,
  )('seed %i: `getNodes` on branches that hold no subpage or async branch shows the same, each called at most once', (seed) => {
    const specs = generate(seed)
    const plain = scenario(specs, 'plain', seed).steps
    cleanup()
    const { steps, reads } = scenario(specs, 'getNodes', seed)
    expect(steps).toEqual(plain)
    for (const count of reads.values()) expect(count).toBe(1)
  })
})

describe('a getter on `nodes` (recorded on canary)', () => {
  it('is read like a plain property: the same calls at each step', () => {
    const reads = new Map<string, number>()
    const branch = (
      id: string,
      children: () => NodeDef[],
      kind = 'submenu',
    ) => {
      const def = toDefs(
        [
          {
            kind: kind as Spec['kind'],
            id,
            label: id,
            children: [],
            async: null,
          },
        ],
        'plain',
        reads,
      )[0] as NodeDef & { nodes?: NodeDef[] }
      delete def.nodes
      let built: NodeDef[] | null = null
      return Object.defineProperty(def, 'nodes', {
        enumerable: true,
        configurable: true,
        get() {
          reads.set(id, (reads.get(id) ?? 0) + 1)
          built ??= children()
          return built
        },
      }) as NodeDef
    }
    const leaves = (prefix: string) =>
      toDefs(
        [1, 2, 3].map((n) => ({
          kind: 'item' as const,
          id: `${prefix}${n}`,
          label: `${prefix} ${n}`,
          children: [],
          async: null,
        })),
        'plain',
        reads,
      )
    const content = [
      branch('status', () => leaves('status')),
      branch('owner', () => [
        branch('team', () => leaves('team')),
        ...leaves('owner'),
      ]),
      branch('settings', () => leaves('setting'), 'subpage'),
    ]
    const steps: Record<string, Record<string, number>> = {}
    const take = (step: string) => {
      steps[step] = Object.fromEntries(reads)
      reads.clear()
    }
    render(<Menu content={content} />)
    take('open')
    act(() => {
      fireEvent.click(document.querySelector('[data-rid="owner"]')!)
    })
    take('open owner')
    act(() => {
      fireEvent.change(screen.getByTestId('root-input'), {
        target: { value: 'team 2' },
      })
    })
    take('deep search')
    act(() => setMenuOpen(false))
    take('close')
    expect(steps).toMatchSnapshot()
  })
})
