import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  CommandMenu,
  useDataList as useCommandDataList,
} from '../../../../command-menu/index.js'
import { ContextMenu } from '../../../../context-menu/index.js'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import type {
  AsyncLoaderResult,
  LoaderComponentProps,
  NodeDef,
  SubmenuRenderParams,
  SubpageContentRenderParams,
} from '../types.js'

// A submenu's or subpage's `getNodes` is called when its branch is first
// needed (UI-855): it opens, a deep search reaches it, or a render reads its
// node's `nodes`. Ship's Filter menu builds each property's values that way.
// Every node type works under it, at any depth. A plain `nodes` is read as
// its node is made, as before.

afterEach(cleanup)

type Parts = typeof DropdownMenu

let log: string[] = []
let reads: Map<string, number> = new Map()
const read = (id: string) => reads.get(id) ?? 0
/** The branches whose `getNodes` has been called, in the order first called. */
const readIds = () => [...reads.keys()]

beforeEach(() => {
  log = []
  reads = new Map()
})

/**
 * Gives `def` a `getNodes` that counts its calls and builds new defs on
 * each, as an app building them would.
 */
function lazyNodes<D extends object>(
  def: D,
  id: string,
  build: () => NodeDef[],
): D {
  return Object.assign(def, {
    getNodes: () => {
      reads.set(id, read(id) + 1)
      return build()
    },
  })
}

type Variant = 'getNodes' | 'plain'

/** `def` with its children: from a counting `getNodes`, or a plain array. */
function withNodes<D extends object>(
  variant: Variant,
  def: D,
  id: string,
  build: () => NodeDef[],
): D {
  if (variant === 'getNodes') return lazyNodes(def, id, build)
  return Object.assign(def, { nodes: build() })
}

function ListItems({ parts }: { parts: Parts }) {
  const { nodes, renderNode } = parts.useDataList()
  return <>{nodes.map(renderNode)}</>
}

/** A submenu's popup content, which reads its `nodes` as it renders. */
function SubmenuBody({
  parts,
  params,
}: {
  parts: Parts
  params: SubmenuRenderParams
}) {
  return (
    <parts.Surface content={params.nodes}>
      <parts.List>
        <ListItems parts={parts} />
      </parts.List>
    </parts.Surface>
  )
}

const item = (parts: Parts, value: string, id?: string): NodeDef => ({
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

/** A submenu whose render reads `nodes` only inside its open popup. */
function submenu(
  parts: Parts,
  variant: Variant,
  id: string,
  build: () => NodeDef[],
  extra: Partial<NodeDef> = {},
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
                <SubmenuBody parts={parts} params={params} />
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

const PROPERTIES = [
  'Status',
  'Assignee',
  'Priority',
  'Label',
  'Project',
  'Cycle',
  'Estimate',
  'Area',
]

/** Ship's Filter menu: 8 properties, each a submenu of many values. */
function filterContent(parts: Parts, variant: Variant): NodeDef[] {
  return PROPERTIES.map((property) =>
    submenu(parts, variant, property.toLowerCase(), () =>
      Array.from({ length: 200 }, (_, index) =>
        item(parts, `${property} ${index}`),
      ),
    ),
  )
}

function Menu({
  parts,
  content,
  context = false,
}: {
  parts: Parts
  content: NodeDef[]
  context?: boolean
}) {
  const Root = parts.Root as React.ComponentType<{
    defaultOpen?: boolean
    children: React.ReactNode
  }>
  const body = (
    <parts.Portal>
      <parts.Positioner>
        <parts.Popup data-testid="popup-root">
          <parts.Surface content={content}>
            <parts.Input data-testid="input" />
            <parts.List>
              <ListItems parts={parts} />
            </parts.List>
          </parts.Surface>
        </parts.Popup>
      </parts.Positioner>
    </parts.Portal>
  )
  return context ? (
    <ContextMenu.Root>
      <ContextMenu.Trigger data-testid="trigger">Area</ContextMenu.Trigger>
      {body}
    </ContextMenu.Root>
  ) : (
    <Root defaultOpen>
      <parts.Trigger>Open</parts.Trigger>
      {body}
    </Root>
  )
}

const rows = () =>
  [...document.querySelectorAll<HTMLElement>('[data-rid]')].map(
    (row) => `${row.dataset.rid} ${row.textContent}`,
  )

const search = (query: string, testId = 'input') =>
  act(() => {
    fireEvent.change(screen.getByTestId(testId), { target: { value: query } })
  })

const click = (element: Element) =>
  act(() => {
    fireEvent.click(element)
  })

const trigger = (id: string) => document.querySelector(`[data-rid="${id}"]`)!

/** What each step shows, for both variants to compare. */
function filterSteps(variant: Variant) {
  const parts = DropdownMenu
  const steps: Record<string, string[]> = {}
  let commits = 0
  const view = render(
    <React.Profiler id="menu" onRender={() => (commits += 1)}>
      <Menu parts={parts} content={filterContent(parts, variant)} />
    </React.Profiler>,
  )
  steps.open = rows()
  steps.readsOnOpen = readIds()
  const counted = [`${commits}`]
  click(trigger('priority'))
  steps['open Priority'] = rows()
  steps.readsAfterPriority = readIds()
  counted.push(`${commits}`)
  search('Label 19')
  steps['search "Label 19"'] = rows()
  steps.readsAfterSearch = readIds()
  counted.push(`${commits}`)
  steps.commits = counted
  view.unmount()
  return steps
}

describe('`getNodes`: opening a menu calls none for a closed branch', () => {
  it('DropdownMenu', () => {
    const parts = DropdownMenu
    render(
      <Menu
        parts={parts}
        content={filterContent(parts, 'getNodes').slice(0, 3)}
      />,
    )
    expect(rows()).toEqual([
      'status status',
      'assignee assignee',
      'priority priority',
    ])
    expect(readIds()).toEqual([])

    click(trigger('status'))
    expect(readIds()).toEqual(['status'])
    expect(rows()).toContain('status/status-199 Status 199')
  })

  it('ContextMenu', async () => {
    const parts = ContextMenu as unknown as Parts
    render(
      <Menu
        parts={parts}
        content={filterContent(parts, 'getNodes').slice(0, 3)}
        context
      />,
    )
    fireEvent.contextMenu(screen.getByTestId('trigger'), {
      clientX: 20,
      clientY: 20,
    })
    await screen.findByTestId('popup-root')
    expect(rows()).toEqual([
      'status status',
      'assignee assignee',
      'priority priority',
    ])
    expect(readIds()).toEqual([])

    click(trigger('assignee'))
    expect(readIds()).toEqual(['assignee'])
    expect(rows()).toContain('assignee/assignee-0 Assignee 0')
  })

  it('a Filter-like menu of 8 submenus: opening it reads none, opening one reads its own, a deep search reads the ones it reaches', () => {
    const lazy = filterSteps('getNodes')
    expect(lazy.readsOnOpen).toEqual([])
    expect(lazy.open).toHaveLength(8)
    expect(lazy.readsAfterPriority).toEqual(['priority'])
    expect(lazy['open Priority']).toContain(
      'priority/priority-199 Priority 199',
    )
    // Every property is reached by a deep search from the root.
    expect(lazy.readsAfterSearch).toEqual([
      'priority',
      ...PROPERTIES.map((property) => property.toLowerCase()).filter(
        (id) => id !== 'priority',
      ),
    ])
    expect(lazy['search "Label 19"'][0]).toBe('label/label-19 label › Label 19')

    // Plain arrays show the same, step by step.
    const plain = filterSteps('plain')
    for (const step of ['open', 'open Priority', 'search "Label 19"']) {
      expect(lazy[step]).toEqual(plain[step])
    }
    // Branches that hold no subpage or async branch cost no extra commit as
    // they're read.
    expect(lazy.commits).toEqual(plain.commits)
  })

  it('a deep search reads only the branches whose rows it includes', () => {
    const parts = DropdownMenu
    const content = [
      submenu(parts, 'getNodes', 'included', () => [item(parts, 'Inside one')]),
      submenu(
        parts,
        'getNodes',
        'trigger-only',
        () => [item(parts, 'Inside two')],
        {
          includeInDeepSearch: 'trigger-only',
        } as Partial<NodeDef>,
      ),
      submenu(
        parts,
        'getNodes',
        'excluded',
        () => [item(parts, 'Inside three')],
        {
          includeInDeepSearch: false,
        } as Partial<NodeDef>,
      ),
      submenu(
        parts,
        'getNodes',
        'not-searched',
        () => [item(parts, 'Inside four')],
        {
          deepSearch: false,
        } as Partial<NodeDef>,
      ),
    ]
    render(<Menu parts={parts} content={content} />)

    search('Inside')

    expect(readIds()).toEqual(['included'])
    expect(rows()).toEqual(['included/inside-one included › Inside one'])
  })

  it('a render that reads `nodes` reads it', () => {
    const parts = DropdownMenu
    let seen: unknown = null
    const def = lazyNodes(
      {
        kind: 'submenu',
        id: 'eager',
        value: 'Eager',
        render: (params: SubmenuRenderParams) => {
          seen = params.nodes.map((node) => node.id)
          return (
            <parts.Submenu>
              <parts.SubmenuTrigger
                {...params.props}
                data-rid={params.props.id}
              >
                Eager
              </parts.SubmenuTrigger>
            </parts.Submenu>
          )
        },
      } as NodeDef,
      'eager',
      () => [item(parts, 'One')],
    )
    render(
      <Menu
        parts={parts}
        content={[def, ...filterContent(parts, 'getNodes').slice(0, 1)]}
      />,
    )

    expect(readIds()).toEqual(['eager'])
    expect(seen).toEqual(['eager/one'])
  })
})

// ============================================================================
// CommandMenu: subpages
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
  render: ({ props, context }) => (
    <CommandMenu.Item {...props} data-rid={props.id}>
      {context.breadcrumbs.map((crumb) => `${crumb.value} › `).join('')}
      {value}
    </CommandMenu.Item>
  ),
})

/** A subpage whose content reads `nodes` only once its page shows. */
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
      renderTrigger: ({ props, context }) => (
        <CommandMenu.SubpageTrigger {...props} data-rid={props.id}>
          {context.breadcrumbs.map((crumb) => `${crumb.value} › `).join('')}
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

describe('`getNodes` in a data-first CommandMenu', () => {
  it('opening it reads no page; pushing one reads only its own', () => {
    const content = ['projects', 'teams', 'people'].map((id) =>
      commandPage('getNodes', id, () =>
        Array.from({ length: 50 }, (_, index) => commandItem(`${id} ${index}`)),
      ),
    )
    render(<CommandMenuWith content={content} />)
    expect(rows()).toEqual([
      'projects projects',
      'teams teams',
      'people people',
    ])
    expect(readIds()).toEqual([])
    // Each page's wrapper mounts with the menu, as with plain arrays.
    expect(log).toEqual(['projects mount', 'teams mount', 'people mount'])

    click(trigger('teams'))
    expect(readIds()).toEqual(['teams'])
    expect(rows()).toContain('teams/teams-49 teams 49')
  })
})

describe('a `getNodes` branch that holds subpages and async branches: they register when it is first read', () => {
  it('a page under a `getNodes` page mounts its wrapper once its parent is read, and its trigger opens it', () => {
    const content = [
      commandPage('getNodes', 'settings', () => [
        commandItem('General'),
        commandPage('plain', 'billing', () => [commandItem('Invoices')]),
      ]),
    ]
    render(<CommandMenuWith content={content} />)
    // The nested page isn't known until its parent's `getNodes` is called.
    expect(log).toEqual(['settings mount'])
    log = []

    click(trigger('settings'))
    expect(readIds()).toEqual(['settings'])
    expect(log).toEqual(['settings/billing mount'])

    click(trigger('settings/billing'))
    expect(rows()).toEqual(['settings/billing/invoices Invoices'])
  })

  it('with plain arrays, the nested page mounts with the menu (unchanged)', () => {
    const content = [
      commandPage('plain', 'settings', () => [
        commandItem('General'),
        commandPage('plain', 'billing', () => [commandItem('Invoices')]),
      ]),
    ]
    render(<CommandMenuWith content={content} />)
    expect(log).toEqual(['settings mount', 'settings/billing mount'])
  })

  it('a deep-search result for a page under a `getNodes` branch opens it', () => {
    const content = [
      commandPage('getNodes', 'settings', () => [
        commandPage('plain', 'billing', () => [commandItem('Invoices')]),
      ]),
    ]
    render(<CommandMenuWith content={content} />)
    expect(log).toEqual(['settings mount'])
    log = []

    search('billing')
    expect(readIds()).toEqual(['settings'])
    expect(log).toEqual(['settings/billing mount'])
    expect(rows()).toContain('settings/billing settings › billing')

    click(trigger('settings/billing'))
    expect(rows()).toEqual(['settings/billing/invoices Invoices'])
  })

  it('an eager loader under a `getNodes` submenu starts once the submenu is read, not with the menu', () => {
    const parts = DropdownMenu
    const loads: string[] = []
    const data = [item(parts, 'Loaded one')]
    const result: AsyncLoaderResult<NodeDef[]> = {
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
    }
    function Loader({ children }: LoaderComponentProps) {
      React.useEffect(() => {
        loads.push('load')
      }, [])
      return <>{children(result)}</>
    }
    const build = (variant: Variant) => [
      submenu(parts, variant, 'outer', () => [
        submenu(parts, 'plain', 'remote', () => [item(parts, 'Static')], {
          asyncNodes: { type: 'static', Loader, loadStrategy: 'eager' },
        } as Partial<NodeDef>),
      ]),
    ]

    // With plain arrays it loads with the menu (the root list's loader),
    // and again in the submenu's list as it opens.
    const steps = (variant: Variant) => {
      loads.length = 0
      const view = render(<Menu parts={parts} content={build(variant)} />)
      const onOpen = [...loads]
      click(trigger('outer'))
      const afterOuter = [...loads]
      click(trigger('outer/remote'))
      const shown = rows()
      view.unmount()
      return { onOpen, afterOuter, shown }
    }
    const plain = steps('plain')
    expect(plain.onOpen).toEqual(['load'])

    const lazy = steps('getNodes')
    expect(lazy.onOpen).toEqual([])
    expect(readIds()).toEqual(['outer'])
    // Read as the submenu opens, it loads in the same commit as with plain
    // arrays, and shows the same rows.
    expect(lazy.afterOuter).toEqual(plain.afterOuter)
    expect(lazy.shown).toEqual(plain.shown)
    expect(lazy.shown).toContain('outer/remote/static Static')
  })

  it('a deep search reaches a lazy loader under a `getNodes` submenu', () => {
    const parts = DropdownMenu
    const data = [item(parts, 'Remote match')]
    function Loader({ children }: LoaderComponentProps) {
      return (
        <>
          {children({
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
          })}
        </>
      )
    }
    const content = [
      submenu(parts, 'getNodes', 'outer', () => [
        submenu(parts, 'plain', 'remote', () => [], {
          asyncNodes: { type: 'static', Loader, loadStrategy: 'lazy' },
        } as Partial<NodeDef>),
      ]),
    ]
    render(<Menu parts={parts} content={content} />)
    expect(readIds()).toEqual([])

    search('Remote match')

    expect(readIds()).toEqual(['outer'])
    expect(rows()).toContain(
      'outer/remote/remote-match outer › remote › Remote match',
    )
  })
})

describe('a `getNodes` branch read in one menu is unread in every other', () => {
  /** A Filter-like submenu with an eager loader nested in it. */
  function remoteContent(loads: string[]) {
    const parts = DropdownMenu
    const result: AsyncLoaderResult<NodeDef[]> = {
      data: [item(parts, 'Loaded')],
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
    }
    function Loader({ children }: LoaderComponentProps) {
      React.useEffect(() => {
        loads.push('load')
      }, [])
      return <>{children(result)}</>
    }
    return [
      submenu(parts, 'getNodes', 'outer', () => [
        submenu(parts, 'plain', 'remote', () => [item(parts, 'Static')], {
          asyncNodes: { type: 'static', Loader, loadStrategy: 'eager' },
        } as Partial<NodeDef>),
      ]),
    ]
  }

  it('a Root mounted again with the same content', () => {
    const loads: string[] = []
    const content = remoteContent(loads)
    const first = render(<Menu parts={DropdownMenu} content={content} />)
    click(trigger('outer'))
    expect(readIds()).toEqual(['outer'])
    expect(loads.length).toBeGreaterThan(0)
    first.unmount()
    reads = new Map()
    loads.length = 0

    render(<Menu parts={DropdownMenu} content={content} />)
    expect(readIds()).toEqual([])
    expect(loads).toEqual([])
  })

  it('two menus open at once with the same content', () => {
    const loads: string[] = []
    const content = remoteContent(loads)
    const first = render(<Menu parts={DropdownMenu} content={content} />)
    click(trigger('outer'))
    // Read in the first menu: its loader loads.
    expect(read('outer')).toBe(1)
    expect(loads.length).toBeGreaterThan(0)
    reads = new Map()
    loads.length = 0

    const second = render(<Menu parts={DropdownMenu} content={content} />, {
      container: document.body.appendChild(document.createElement('div')),
    })
    expect(readIds()).toEqual([])
    expect(loads).toEqual([])
    second.unmount()
    first.unmount()
  })

  it('the same def under two parents: each registers what it holds when it is read, and `getNodes` is called once', () => {
    const shared = commandPage('getNodes', 'shared', () => [
      commandItem('General'),
      commandPage('plain', 'nested', () => [commandItem('Deep')]),
    ])
    const content = [
      shared,
      commandPage('plain', 'other', () => [shared, commandItem('Other row')]),
    ]
    render(<CommandMenuWith content={content} />)
    expect(log).toEqual(['shared mount', 'other mount', 'other/shared mount'])
    log = []

    click(trigger('shared'))
    expect(log).toEqual(['shared/nested mount'])
    expect(read('shared')).toBe(1)
  })
})

describe('a `getNodes` that builds new defs on every call', () => {
  it('in a DropdownMenu submenu: renders every row, called once', () => {
    const parts = DropdownMenu
    let calls = 0
    const def = {
      kind: 'submenu',
      id: 'status',
      value: 'status',
      getNodes: () => {
        calls += 1
        return [item(parts, 'Backlog'), item(parts, 'Done')]
      },
      render: (params: SubmenuRenderParams) => (
        <parts.Submenu>
          <parts.SubmenuTrigger {...params.props} data-rid={params.props.id}>
            status
          </parts.SubmenuTrigger>
          <parts.Portal>
            <parts.Positioner>
              <parts.Popup>
                <SubmenuBody parts={parts} params={params} />
              </parts.Popup>
            </parts.Positioner>
          </parts.Portal>
        </parts.Submenu>
      ),
    } as NodeDef
    render(<Menu parts={parts} content={[def]} />)
    expect(calls).toBe(0)

    click(trigger('status'))
    expect(rows()).toEqual([
      'status status',
      'status/backlog Backlog',
      'status/done Done',
    ])
    search('Done')
    expect(rows()).toContain('status/done status › Done')
    expect(calls).toBe(1)
  })

  it('in a data-first CommandMenu subpage: renders every row, called once', () => {
    let calls = 0
    const def = commandPage('plain', 'teams', () => [])
    delete (def as { nodes?: unknown }).nodes
    ;(def as { getNodes: () => NodeDef[] }).getNodes = () => {
      calls += 1
      return [commandItem('Design'), commandItem('Platform')]
    }
    render(<CommandMenuWith content={[def]} />)
    expect(calls).toBe(0)

    click(trigger('teams'))
    expect(rows()).toEqual(['teams/design Design', 'teams/platform Platform'])
    search('Plat', 'input-teams')
    expect(rows()).toEqual(['teams/platform Platform'])
    expect(calls).toBe(1)
  })
})

describe('a `getNodes` branch read outside a render', () => {
  it('is published as the read task ends: its nested page registers', async () => {
    let captured: { children: unknown } | null = null
    const settings = commandPage('getNodes', 'settings', () => [
      commandPage('plain', 'billing', () => [commandItem('Invoices')]),
    ]) as NodeDef & { renderTrigger: (params: unknown) => React.ReactNode }
    const renderTrigger = settings.renderTrigger
    settings.renderTrigger = (params) => {
      captured = (params as { node: { children: unknown } }).node
      return renderTrigger(params)
    }
    render(<CommandMenuWith content={[settings]} />)
    expect(log).toEqual(['settings mount'])
    log = []

    // As an `onHighlightChange` handler reading the node would.
    await act(async () => {
      void captured!.children
    })

    expect(readIds()).toEqual(['settings'])
    expect(log).toEqual(['settings/billing mount'])
  })
})

describe("a `getNodes` branch in a surface with `asyncContentMode: 'append'`", () => {
  it('stays unread as the menu opens, and is called once when it opens', () => {
    const parts = DropdownMenu
    let calls = 0
    const status = submenu(parts, 'plain', 'status', () => [])
    delete (status as { nodes?: unknown }).nodes
    ;(status as { getNodes: () => NodeDef[] }).getNodes = () => {
      calls += 1
      return [item(parts, 'Backlog'), item(parts, 'Done')]
    }
    const loaded: AsyncLoaderResult<NodeDef[]> = {
      data: [item(parts, 'Loaded')],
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
    }
    const asyncContent = {
      type: 'static' as const,
      loadStrategy: 'eager' as const,
      Loader: ({ children }: LoaderComponentProps) => <>{children(loaded)}</>,
    }
    render(
      <parts.Root defaultOpen>
        <parts.Trigger>Open</parts.Trigger>
        <parts.Portal>
          <parts.Positioner>
            <parts.Popup>
              <parts.Surface
                content={[status]}
                asyncContent={asyncContent}
                asyncContentMode="append"
              >
                <parts.List>
                  <ListItems parts={parts} />
                </parts.List>
              </parts.Surface>
            </parts.Popup>
          </parts.Positioner>
        </parts.Portal>
      </parts.Root>,
    )
    expect(rows()).toEqual(['status status', 'loaded Loaded'])
    expect(calls).toBe(0)

    click(trigger('status'))
    expect(rows()).toContain('status/done Done')
    expect(calls).toBe(1)
  })
})

describe('two levels of `getNodes` branches over subpages and loaders', () => {
  it('pages two levels down register as each parent is read, open, and are found by a deep search', () => {
    const build = (variant: Variant) => [
      commandPage(variant, 'outer', () => [
        commandItem('Outer row'),
        commandPage(variant, 'mid', () => [
          commandItem('Mid row'),
          commandPage('plain', 'leaf', () => [commandItem('Invoices')]),
        ]),
      ]),
    ]

    // With plain arrays every page's wrapper mounts with the menu.
    const plain = render(<CommandMenuWith content={build('plain')} />)
    expect(log).toEqual([
      'outer mount',
      'outer/mid mount',
      'outer/mid/leaf mount',
    ])
    plain.unmount()
    log = []

    const view = render(<CommandMenuWith content={build('getNodes')} />)
    expect(log).toEqual(['outer mount'])
    log = []
    click(trigger('outer'))
    expect(readIds()).toEqual(['outer'])
    expect(log).toEqual(['outer/mid mount'])
    log = []
    click(trigger('outer/mid'))
    expect(readIds()).toEqual(['outer', 'mid'])
    expect(log).toEqual(['outer/mid/leaf mount'])
    click(trigger('outer/mid/leaf'))
    expect(rows()).toEqual(['outer/mid/leaf/invoices Invoices'])
    view.unmount()

    // A deep search from the root reads both, and its result opens the page.
    reads = new Map()
    log = []
    render(<CommandMenuWith content={build('getNodes')} />)
    log = []
    search('leaf')
    expect(readIds()).toEqual(['outer', 'mid'])
    expect(log).toEqual(['outer/mid mount', 'outer/mid/leaf mount'])
    expect(rows()).toContain('outer/mid/leaf outer › mid › leaf')
    click(trigger('outer/mid/leaf'))
    expect(rows()).toEqual(['outer/mid/leaf/invoices Invoices'])
    expect(read('outer')).toBe(1)
    expect(read('mid')).toBe(1)
  })

  it('loaders two levels down load per their mode once their parents are read, and a deep search reaches them', () => {
    const parts = DropdownMenu
    const loads: string[] = []
    const loader = (name: string) => {
      // One result per loader: a new one each render would graft again.
      const result: AsyncLoaderResult<NodeDef[]> = {
        data: [item(parts, `${name} result`)],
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
      }
      return function Loader({ query, children }: LoaderComponentProps) {
        React.useEffect(() => {
          loads.push(`${name}:${query}`)
        }, [query])
        return <>{children(result)}</>
      }
    }
    const loaders = {
      lazy: loader('lazy'),
      eager: loader('eager'),
      parentOpen: loader('parent-open'),
    }
    const build = (variant: Variant) => [
      submenu(parts, variant, 'outer', () => [
        submenu(parts, variant, 'mid', () => [
          submenu(parts, 'plain', 'lazy', () => [], {
            asyncNodes: {
              type: 'static',
              Loader: loaders.lazy,
              loadStrategy: 'lazy',
            },
          } as Partial<NodeDef>),
          submenu(parts, 'plain', 'eager', () => [], {
            asyncNodes: {
              type: 'static',
              Loader: loaders.eager,
              loadStrategy: 'eager',
            },
          } as Partial<NodeDef>),
          submenu(parts, 'plain', 'parent-open', () => [], {
            asyncNodes: {
              type: 'query',
              Loader: loaders.parentOpen,
              initialQueryBehavior: { value: '', loadWhen: 'parent-open' },
            },
          } as Partial<NodeDef>),
        ]),
      ]),
    ]
    const steps = (variant: Variant) => {
      loads.length = 0
      const view = render(<Menu parts={parts} content={build(variant)} />)
      const onOpen = [...loads].sort()
      click(trigger('outer'))
      click(trigger('outer/mid'))
      const afterMid = [...new Set(loads)].sort()
      view.unmount()
      loads.length = 0
      render(<Menu parts={parts} content={build(variant)} />)
      search('result')
      const searched = rows()
      // What the search loaded (the empty query's loads as the menu opens
      // are what `getNodes` defers).
      const searchLoads = [...new Set(loads)]
        .filter((load) => load.endsWith(':result'))
        .sort()
      cleanup()
      return { onOpen, afterMid, searched, searchLoads }
    }

    const plain = steps('plain')
    expect(plain.onOpen).toEqual(['eager:', 'lazy:', 'parent-open:'])
    reads = new Map()
    const lazy = steps('getNodes')
    // Not known until both parents are read.
    expect(lazy.onOpen).toEqual([])
    // Then every mode loads as it does with plain arrays.
    expect(lazy.afterMid).toEqual(plain.afterMid)
    expect(lazy.afterMid).toEqual(
      expect.arrayContaining(['eager:', 'parent-open:']),
    )
    // A deep search reads both and reaches every loader's rows.
    expect(lazy.searchLoads).toEqual(plain.searchLoads)
    expect(lazy.searched).toEqual(plain.searched)
    expect(lazy.searched).toEqual(
      expect.arrayContaining([
        'outer/mid/lazy/lazy-result outer › mid › lazy › lazy result',
        'outer/mid/eager/eager-result outer › mid › eager › eager result',
      ]),
    )
    expect(read('outer')).toBe(2)
    expect(read('mid')).toBe(2)
  })
})
