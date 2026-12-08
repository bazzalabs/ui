import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  CommandMenu,
  useDataList as useCommandDataList,
} from '../../../../command-menu/index.js'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import type {
  AsyncLoaderResult,
  LoaderComponentProps,
  NodeDef,
  SubmenuRenderParams,
  SubpageContentRenderParams,
} from '../types.js'

// `getNodes` branches through content re-supplied with new defs, and a
// branch's own loader (UI-855, review round 1 of 716169cf). Each case runs
// the same menu with plain `nodes` and with `getNodes`, and the two must show
// the same: pages that stay open, loaders that stay mounted, rows and their
// order. `getNodes` is called only as its rule says: never for a branch that
// wasn't read, and once per new def object for one that was, when something
// needs it.

afterEach(cleanup)

type Variant = 'plain' | 'getNodes'
const parts = DropdownMenu

let log: string[] = []
let calls = new Map<string, number>()
const called = (id: string) => calls.get(id) ?? 0

beforeEach(() => {
  log = []
  calls = new Map()
})

/** `def` with its children: a counting `getNodes` (new defs each call), or a plain array. */
function withNodes<D extends object>(
  variant: Variant,
  def: D,
  id: string,
  build: () => NodeDef[],
): D {
  if (variant === 'plain') return Object.assign(def, { nodes: build() })
  return Object.assign(def, {
    getNodes: () => {
      calls.set(id, called(id) + 1)
      return build()
    },
  })
}

const ok = (data: NodeDef[]): AsyncLoaderResult<NodeDef[]> => ({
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

/** A loader component that logs its mounts, with one stable result. */
function loggedLoader(name: string, data: NodeDef[]) {
  const result = ok(data)
  return function Loader({ children }: LoaderComponentProps) {
    React.useEffect(() => {
      log.push(`${name} mount`)
      return () => {
        log.push(`${name} unmount`)
      }
    }, [])
    return <>{children(result)}</>
  }
}

function ListItems() {
  const { nodes, renderNode } = parts.useDataList()
  return <>{nodes.map(renderNode)}</>
}

function SubmenuBody({ params }: { params: SubmenuRenderParams }) {
  return (
    <parts.Surface content={params.nodes}>
      <parts.List>
        <ListItems />
      </parts.List>
    </parts.Surface>
  )
}

const item = (value: string, id?: string): NodeDef => ({
  kind: 'item',
  ...(id ? { id } : {}),
  value,
  render: ({ props, context }) => (
    <parts.Item {...props} data-rid={props.id}>
      {context.breadcrumbs.map((crumb) => `${crumb.value} › `).join('')}
      {value}
    </parts.Item>
  ),
})

function submenu(
  variant: Variant,
  id: string,
  build: () => NodeDef[],
  extra: Record<string, unknown> = {},
): NodeDef {
  return withNodes(
    variant,
    {
      kind: 'submenu',
      id,
      value: id,
      ...extra,
      render: (params: SubmenuRenderParams) => (
        <parts.Submenu>
          <parts.SubmenuTrigger {...params.props} data-rid={params.props.id}>
            {params.props.value}
          </parts.SubmenuTrigger>
          <parts.Portal>
            <parts.Positioner>
              <parts.Popup data-testid={`popup-${params.props.id}`}>
                <SubmenuBody params={params} />
              </parts.Popup>
            </parts.Positioner>
          </parts.Portal>
        </parts.Submenu>
      ),
    } as NodeDef,
    id,
    build,
  )
}

const group = (id: string, nodes: NodeDef[]): NodeDef =>
  ({ kind: 'group', id, nodes }) as unknown as NodeDef

function Menu({
  content,
  surface = {},
  root = {},
}: {
  content: NodeDef[]
  surface?: Record<string, unknown>
  root?: Record<string, unknown>
}) {
  const Root = parts.Root as React.ComponentType<Record<string, unknown>>
  return (
    <Root defaultOpen {...root}>
      <parts.Trigger>Open</parts.Trigger>
      <parts.Portal>
        <parts.Positioner>
          <parts.Popup data-testid="popup-root">
            <parts.Surface content={content} {...surface}>
              <parts.Input data-testid="input" />
              <parts.List>
                <ListItems />
              </parts.List>
            </parts.Surface>
          </parts.Popup>
        </parts.Positioner>
      </parts.Portal>
    </Root>
  )
}

const rows = () =>
  [...document.querySelectorAll<HTMLElement>('[data-rid]')].map(
    (row) => `${row.dataset.rid} ${row.textContent}`,
  )
const click = (id: string) =>
  act(() => {
    fireEvent.click(document.querySelector(`[data-rid="${id}"]`)!)
  })
const search = (query: string, testId = 'input') =>
  act(() => {
    fireEvent.change(screen.getByTestId(testId), { target: { value: query } })
  })
const flush = () => act(async () => {})

/** Takes what was logged since the last take. */
const take = () => {
  const taken = log
  log = []
  return taken
}

/** Runs `steps` with plain arrays, then with `getNodes`; returns both. */
async function both<T>(steps: (variant: Variant) => Promise<T> | T) {
  const plain = await steps('plain')
  cleanup()
  log = []
  calls = new Map()
  const lazy = await steps('getNodes')
  return { plain, lazy }
}

// ============================================================================
// CommandMenu pages
// ============================================================================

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

function CommandRows() {
  const { nodes, renderNode } = useCommandDataList()
  return <>{nodes.map(renderNode)}</>
}

function PageBody({ params }: { params: SubpageContentRenderParams }) {
  return (
    <CommandMenu.Surface content={params.nodes}>
      <CommandMenu.Input data-testid={`input-${params.pageId}`} />
      <CommandMenu.List>
        <CommandRows />
      </CommandMenu.List>
    </CommandMenu.Surface>
  )
}

const commandItem = (value: string): NodeDef => ({
  kind: 'item',
  value,
  render: ({ props }) => (
    <CommandMenu.Item {...props} data-rid={props.id}>
      {value}
    </CommandMenu.Item>
  ),
})

function commandPage(
  variant: Variant,
  id: string,
  build: () => NodeDef[],
): NodeDef {
  return withNodes(
    variant,
    {
      kind: 'subpage',
      id,
      value: id,
      renderTrigger: ({ props }) => (
        <CommandMenu.SubpageTrigger {...props} data-rid={props.id}>
          {id}
        </CommandMenu.SubpageTrigger>
      ),
      renderContent: (params: SubpageContentRenderParams) => (
        <Wrapper name={params.pageId}>
          <CommandMenu.Subpage pageId={params.pageId}>
            <PageBody params={params} />
          </CommandMenu.Subpage>
        </Wrapper>
      ),
    } as NodeDef,
    id,
    build,
  )
}

function CommandMenuWith({ content }: { content: NodeDef[] }) {
  return (
    <CommandMenu.Root defaultOpen>
      <CommandMenu.Portal>
        <CommandMenu.Popup aria-label="Commands">
          <CommandMenu.Surface content={content}>
            <CommandMenu.Input data-testid="input" />
            <CommandMenu.List>
              <CommandRows />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

describe('content re-supplied with new defs while a page under a read `getNodes` branch is open', () => {
  it('a plain page under a `getNodes` page stays open (opus-2 P1)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const build = () => [
        commandPage(variant, 'settings', () => [
          commandItem('General'),
          commandPage('plain', 'billing', () => [commandItem('Invoices')]),
        ]),
        commandItem('Root row'),
      ]
      const view = render(<CommandMenuWith content={build()} />)
      click('settings')
      click('settings/billing')
      await flush()
      const before = rows()
      take()
      view.rerender(<CommandMenuWith content={build()} />)
      await flush()
      return { before, after: rows(), log: take(), calls: called('settings') }
    })
    expect(lazy.after).toEqual(['settings/billing/invoices Invoices'])
    expect({ ...lazy, calls: 0 }).toEqual({ ...plain, calls: 0 })
    // Once as it opened, once for the new def a walk needed.
    expect(lazy.calls).toBe(2)
  })

  it('a page under a `getNodes` page under a plain page stays open (opus-2 P1c)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const build = () => [
        commandPage('plain', 'settings', () => [
          commandPage(variant, 'billing', () => [
            commandItem('Invoices'),
            commandPage('plain', 'deep', () => [commandItem('Deep row')]),
          ]),
        ]),
      ]
      const view = render(<CommandMenuWith content={build()} />)
      click('settings')
      click('settings/billing')
      click('settings/billing/deep')
      await flush()
      const before = rows()
      take()
      view.rerender(<CommandMenuWith content={build()} />)
      await flush()
      return { before, after: rows(), log: take() }
    })
    expect(lazy.after).toEqual(['settings/billing/deep/deep-row Deep row'])
    expect(lazy).toEqual(plain)
  })

  it('a submenu open under a `getNodes` submenu stays open (opus-2 P1b)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const build = () => [
        submenu(variant, 'outer', () => [
          submenu(variant, 'mid', () => [item('Deep')]),
        ]),
      ]
      const view = render(<Menu content={build()} />)
      click('outer')
      click('outer/mid')
      await flush()
      const before = rows()
      view.rerender(<Menu content={build()} />)
      await flush()
      return { before, after: rows() }
    })
    expect(lazy.after).toContain('outer/mid/deep Deep')
    expect(lazy).toEqual(plain)
  })
})

describe('an eager loader under a read `getNodes` branch, through re-supplied content', () => {
  const remote = (Loader: React.ComponentType<LoaderComponentProps>) =>
    submenu('plain', 'remote', () => [item('Static')], {
      asyncNodes: { type: 'static', Loader, loadStrategy: 'eager' },
    })

  it('a new group around the same read `getNodes` submenu keeps the loader mounted (opus-1 probe2 B, opus-2 P2)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const Loader = loggedLoader('loader', [item('Loaded row')])
      const filter = submenu(variant, 'filter', () => [remote(Loader)])
      const make = () => [group('g', [filter]), item('Root row')]
      const view = render(<Menu content={make()} />)
      click('filter')
      await flush()
      take()
      view.rerender(<Menu content={make()} />)
      await flush()
      const afterRerender = take()
      search('Loaded')
      await flush()
      return { afterRerender, searched: rows(), calls: called('filter') }
    })
    expect(lazy.afterRerender).toEqual([])
    expect(lazy.searched).toContain(
      'filter/remote/loaded-row filter › remote › Loaded row',
    )
    expect(lazy).toEqual({ ...plain, calls: 1 })
  })

  it.each([
    'fresh-all',
    'keep-lazy',
  ])('read by a deep search, then content refreshed (%s) (opus-2 P2b)', async (keep) => {
    const { plain, lazy } = await both(async (variant) => {
      const Loader = loggedLoader('loader', [item('Loaded row')])
      const makeMid = () => submenu(variant, 'mid', () => [remote(Loader)])
      const constMid = makeMid()
      const build = () => [
        group('grp', [keep === 'keep-lazy' ? constMid : makeMid()]),
        item('Root row'),
      ]
      const view = render(<Menu content={build()} />)
      await flush()
      search('Static')
      await flush()
      search('')
      await flush()
      take()
      view.rerender(<Menu content={build()} />)
      await flush()
      const afterRerender = take()
      search('Loaded')
      await flush()
      return { afterRerender, afterSearch: take(), rows: rows() }
    })
    expect(lazy.afterRerender).toEqual([])
    expect(lazy.rows).toContain(
      'mid/remote/loaded-row mid › remote › Loaded row',
    )
    expect(lazy).toEqual(plain)
    expect(called('mid')).toBe(keep === 'keep-lazy' ? 1 : 2)
  })

  it('fresh content each render, the branch open or closed: no loader churn (opus-1 probe2 E)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const Loader = loggedLoader('loader', [item('Loaded')])
      const make = () => [
        submenu(variant, 'filter', () => [remote(Loader)]),
        submenu('plain', 'other', () => [item('o')]),
      ]
      const view = render(<Menu content={make()} />)
      click('filter')
      await flush()
      take()
      view.rerender(<Menu content={make()} />)
      await flush()
      const open = { log: take(), rows: rows() }
      click('other')
      await flush()
      take()
      view.rerender(<Menu content={make()} />)
      await flush()
      return { open, closed: { log: take(), rows: rows() } }
    })
    expect(lazy.open.log).toEqual([])
    expect(lazy.closed.log).toEqual([])
    expect(lazy).toEqual(plain)
  })
})

describe('a `getNodes` branch with its own loader (opus-1 probe2 A, C, C1; opus-2 P5)', () => {
  it.each([
    'eager',
    'parent-open',
  ])('%s: nothing is called as the menu opens; its rows show once read, in plain order', async (mode) => {
    const { plain, lazy } = await both(async (variant) => {
      const Loader = loggedLoader('loader', [item('Loaded row')])
      const asyncNodes =
        mode === 'eager'
          ? { type: 'static', Loader, loadStrategy: 'eager' }
          : {
              type: 'query',
              Loader,
              initialQueryBehavior: { value: '', loadWhen: 'parent-open' },
            }
      const content = [
        submenu(variant, 'remote', () => [item('Static')], { asyncNodes }),
        item('Root row'),
      ]
      const view = render(<Menu content={content} />)
      await flush()
      const onOpen = { calls: called('remote'), loads: take() }
      search('row')
      await flush()
      const searched = rows()
      search('')
      click('remote')
      await flush()
      const opened = rows()
      view.unmount()
      return { onOpen, searched, opened }
    })
    expect(lazy.onOpen.calls).toBe(0)
    // The loader may still prefetch as its mode says.
    expect(lazy.onOpen.loads).toEqual(plain.onOpen.loads)
    expect(lazy.searched).toEqual(plain.searched)
    expect(lazy.searched).toContain('remote/loaded-row remote › Loaded row')
    expect(lazy.opened).toEqual(plain.opened)
    expect(called('remote')).toBe(1)
  })

  it('a lazy loader that has loaded once: the closed branch is not called again on re-supply (opus-1 probe2 C, C0)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const result = ok([item('Remote')])
      const Loader = ({ children }: LoaderComponentProps) => (
        <>{children(result)}</>
      )
      const make = () => [
        submenu(variant, 'status', () => [item('Backlog')], {
          asyncNodes: { type: 'static', Loader, loadStrategy: 'lazy' },
        }),
        submenu(variant, 'other', () => [item('X')]),
      ]
      const view = render(<Menu content={make()} />)
      // The loader loads for a search, then the branch is opened and closed.
      search('Remote')
      await flush()
      search('')
      click('status')
      click('other')
      await flush()
      calls = new Map()
      view.rerender(<Menu content={make()} />)
      view.rerender(<Menu content={make()} />)
      await flush()
      const closed = { calls: called('status'), rows: rows() }
      search('Remote')
      await flush()
      const searched = rows()
      search('')
      click('status')
      await flush()
      const opened = { calls: called('status'), rows: rows() }
      return { closed, opened, searched }
    })
    expect(lazy.closed.calls).toBe(0)
    // A search, then opening it, reads it once, and shows what plain
    // arrays show.
    expect(lazy.opened.calls).toBe(1)
    expect(lazy.searched).toContain('status/remote status › Remote')
    expect({
      closed: lazy.closed.rows,
      opened: lazy.opened.rows,
      searched: lazy.searched,
    }).toEqual({
      closed: plain.closed.rows,
      opened: plain.opened.rows,
      searched: plain.searched,
    })
  })

  it('a closed `getNodes` parent over a nested loader that loaded is read once per new def, as plain arrays resolve it (opus-1 probe2 D)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const result = ok([item('Remote')])
      const Loader = ({ children }: LoaderComponentProps) => (
        <>{children(result)}</>
      )
      const make = () => [
        submenu(variant, 'filter', () => [
          submenu('plain', 'remote', () => [item('S')], {
            asyncNodes: { type: 'static', Loader, loadStrategy: 'lazy' },
          }),
        ]),
        submenu('plain', 'other', () => [item('X')]),
      ]
      const view = render(<Menu content={make()} />)
      click('filter')
      click('filter/remote')
      click('other')
      await flush()
      calls = new Map()
      view.rerender(<Menu content={make()} />)
      await flush()
      const afterRerender = { rows: rows(), calls: called('filter') }
      search('Remote')
      await flush()
      return { afterRerender, searched: rows() }
    })
    expect(lazy.afterRerender.calls).toBeLessThanOrEqual(1)
    expect(lazy.afterRerender.rows).toEqual(plain.afterRerender.rows)
    expect(lazy.searched).toEqual(plain.searched)
  })
})

describe('append mode over `getNodes` branches', () => {
  const appendMenu = (
    variant: Variant,
    content: (variant: Variant) => NodeDef[],
    loaded: NodeDef[],
    root: Record<string, unknown> = {},
  ) => {
    const result = ok(loaded)
    const asyncContent = {
      type: 'static' as const,
      loadStrategy: 'eager' as const,
      Loader: ({ children }: LoaderComponentProps) => <>{children(result)}</>,
    }
    render(
      <Menu
        content={content(variant)}
        root={root}
        surface={{ asyncContent, asyncContentMode: 'append' }}
      />,
    )
  }

  it('deep-search rows under a read branch keep their local-first order (opus-1 probe4, opus-2 P9)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      appendMenu(
        variant,
        (v) => [
          submenu(v, 'fruits', () => [item('Apple pie local')]),
          item('Applesauce local'),
        ],
        [item('Apple')],
      )
      await flush()
      search('Apple')
      await flush()
      return rows()
    })
    expect(lazy[0]).toBe('fruits/apple-pie-local fruits › Apple pie local')
    expect(lazy).toEqual(plain)
  })

  it('with `idScope="menu"`, a loaded row repeating one under a `getNodes` branch is dropped (opus-2 P10)', async () => {
    const { plain, lazy } = await both(async (variant) => {
      const warnings: string[] = []
      const warn = console.warn
      console.warn = (message: unknown) => {
        warnings.push(String(message))
      }
      try {
        appendMenu(
          variant,
          (v) => [submenu(v, 'fruits', () => [item('Apple local', 'apple')])],
          [item('Apple', 'apple')],
          { idScope: 'menu' },
        )
        await flush()
        search('Apple')
        await flush()
      } finally {
        console.warn = warn
      }
      return { rows: rows(), warnings }
    })
    expect(lazy.warnings).toEqual([])
    expect(lazy).toEqual(plain)
  })
})
