import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { useMenuTree } from './contexts/menu-tree-context.js'
import { useMaybeMenuSurfaceTier } from './contexts/surface-tier-context.js'
import {
  DataPopupContext,
  type DataPopupContextValue,
  DataSurfaceContext,
  type DataSurfaceContextValue,
  useMaybeDataList,
  useMaybeDataSurfaceContext,
} from './data-first/context.js'
import { useMaybeSurfaceData } from './data-first/surface-data-context.js'
import type { NodeDef } from './data-first/types.js'
import type { MenuTreeStore } from './store/MenuTreeStore.js'

/**
 * Data-first parts read their popup's data from the menu tree and their
 * Surface's data from an unpublished context. The published
 * `DataPopupContext` and `DataSurfaceContext` are still provided where they
 * were, with the same values, and no longer steer the parts below them.
 */

function Rows() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return <>{nodes.map(renderNode)}</>
}

const item = (id: string, label = id): NodeDef => ({
  kind: 'item',
  id,
  value: label,
  render: ({ props }) => (
    <DropdownMenu.Item {...props} data-testid={`item-${id}`}>
      {label}
    </DropdownMenu.Item>
  ),
})

interface Seen {
  published: DataSurfaceContextValue | null
  own: DataSurfaceContextValue | null
  /** The rows the List shows, as this render sees them. */
  content: readonly NodeDef[] | undefined
}

function SurfaceProbe({ log }: { log: Seen[] }) {
  const published = useMaybeDataSurfaceContext()
  const own = useMaybeSurfaceData()
  log.push({ published, own, content: own?.content })
  return null
}

interface PopupSeen {
  published: DataPopupContextValue | null
  surface: DataSurfaceContextValue | null | undefined
}

function PopupProbe({ log }: { log: PopupSeen[] }) {
  const tree = useMenuTree()
  const popupId = useMaybeMenuSurfaceTier()?.surfaceId ?? ''
  const data = tree.useState('popup', popupId)
  log.push({
    published: React.useContext(DataPopupContext),
    surface: data.surface,
  })
  return null
}

function Menu({
  content,
  surfaceLog,
  popupLog,
  around,
}: {
  content: NodeDef[]
  surfaceLog: Seen[]
  popupLog: PopupSeen[]
  around?: (list: React.ReactNode) => React.ReactNode
}) {
  const list = (
    <DropdownMenu.List>
      <Rows />
    </DropdownMenu.List>
  )
  return (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <PopupProbe log={popupLog} />
            <DropdownMenu.Surface content={content}>
              <SurfaceProbe log={surfaceLog} />
              {around ? around(list) : list}
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

describe('a data-first Surface’s data', () => {
  it('is the published DataSurfaceContext’s value, in the render that changes it', async () => {
    const surfaceLog: Seen[] = []
    const popupLog: PopupSeen[] = []
    const first = [item('alpha')]
    const second = [item('beta')]
    const { rerender } = render(
      <Menu content={first} surfaceLog={surfaceLog} popupLog={popupLog} />,
    )
    await screen.findByTestId('item-alpha')
    rerender(
      <Menu content={second} surfaceLog={surfaceLog} popupLog={popupLog} />,
    )
    await screen.findByTestId('item-beta')
    expect(screen.queryByTestId('item-alpha')).toBeNull()

    for (const seen of surfaceLog) {
      expect(seen.own).not.toBeNull()
      expect(seen.own).toBe(seen.published)
    }
    expect(surfaceLog.at(-1)?.content?.map((node) => node.id)).toEqual(['beta'])
  })

  it('is the popup’s, in the tree, as the published DataPopupContext has it', async () => {
    const surfaceLog: Seen[] = []
    const popupLog: PopupSeen[] = []
    render(
      <Menu
        content={[item('alpha')]}
        surfaceLog={surfaceLog}
        popupLog={popupLog}
      />,
    )
    await screen.findByTestId('item-alpha')
    await act(async () => {})
    const last = popupLog.at(-1)
    expect(last?.surface).toBe(surfaceLog.at(-1)?.own)
    expect(last?.published?.dataSurfaceContext).toBe(last?.surface)
    expect(last?.published?.resolvedNodes?.content).toBe(
      surfaceLog.at(-1)?.own?.content,
    )
  })
})

describe('a consumer’s own DataSurfaceContext provider', () => {
  const fake: DataSurfaceContextValue = {
    content: [item('fake', 'Fake')],
    asyncContentMode: 'replace',
    asyncContentReveal: 'stream',
    deepSearchConfig: {},
    includeInDeepSearch: 'auto',
    filter: false,
    listId: 'consumer',
  } as unknown as DataSurfaceContextValue

  it('gives the consumer’s code its value, and doesn’t steer the List below it', async () => {
    const seen: (DataSurfaceContextValue | null)[] = []
    function ConsumerProbe() {
      seen.push(useMaybeDataSurfaceContext())
      return null
    }
    render(
      <Menu
        content={[item('real', 'Real')]}
        surfaceLog={[]}
        popupLog={[]}
        around={(list) => (
          <DataSurfaceContext.Provider value={fake}>
            <ConsumerProbe />
            {list}
          </DataSurfaceContext.Provider>
        )}
      />,
    )
    await screen.findByTestId('item-real')
    expect(screen.queryByTestId('item-fake')).toBeNull()
    expect(seen.at(-1)).toBe(fake)
  })

  it('doesn’t turn a composable List into a data-first one', async () => {
    const lists: unknown[] = []
    function DataListProbe() {
      lists.push(useMaybeDataList())
      return null
    }
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DataSurfaceContext.Provider value={fake}>
                  <DropdownMenu.List>
                    <DataListProbe />
                    <DropdownMenu.Item>Composed</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DataSurfaceContext.Provider>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await screen.findByText('Composed')
    expect(lists.length).toBeGreaterThan(0)
    expect(lists.every((list) => list === null)).toBe(true)
  })
})

describe('a popup’s data surface', () => {
  it('is forgotten when its Surface goes, while the popup stays', async () => {
    const popupLog: PopupSeen[] = []
    function Shell({ dataFirst }: { dataFirst: boolean }) {
      return (
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <PopupProbe log={popupLog} />
                {dataFirst ? (
                  <DropdownMenu.Surface content={[item('alpha')]}>
                    <DropdownMenu.List>
                      <Rows />
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                ) : (
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>Composed</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                )}
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )
    }
    const { rerender } = render(<Shell dataFirst />)
    await screen.findByTestId('item-alpha')
    await act(async () => {})
    expect(popupLog.at(-1)?.published?.dataSurfaceContext).not.toBeNull()
    rerender(<Shell dataFirst={false} />)
    await screen.findByText('Composed')
    await act(async () => {})
    expect(popupLog.at(-1)?.published?.dataSurfaceContext).toBeNull()
  })
})

describe('a popup’s data-first subpages', () => {
  const page = (id: string): NodeDef => ({
    kind: 'subpage',
    id,
    value: id,
    nodes: [item(`${id}-row`)],
    renderTrigger: ({ props }) => (
      <DropdownMenu.SubpageTrigger {...props} data-testid={`trigger-${id}`}>
        {id}
      </DropdownMenu.SubpageTrigger>
    ),
    renderContent: ({ pageId, nodes }) => (
      <>
        <span data-testid={`content-${id}`} />
        <DropdownMenu.Subpage pageId={pageId}>
          <DropdownMenu.Surface content={nodes}>
            <DropdownMenu.List>
              <Rows />
            </DropdownMenu.List>
          </DropdownMenu.Surface>
        </DropdownMenu.Subpage>
      </>
    ),
  })

  function Pages({ onTree }: { onTree?: (tree: MenuTreeStore) => void }) {
    function TreeProbe() {
      onTree?.(useMenuTree())
      return null
    }
    const [popupLog] = React.useState<PopupSeen[]>([])
    lastPopupLog = popupLog
    return (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <PopupProbe log={popupLog} />
              <TreeProbe />
              <DropdownMenu.Surface content={[page('a'), page('b')]}>
                <DropdownMenu.List>
                  <Rows />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }
  let lastPopupLog: PopupSeen[] = []

  it('ignore a slot published for content the root surface no longer has', async () => {
    render(<Pages />)
    await screen.findByTestId('content-a')
    await act(async () => {})
    const published = lastPopupLog.at(-1)?.published
    act(() => {
      published?.setResolvedNodes(
        (current) => current && { ...current, content: [] },
      )
    })
    expect(screen.queryByTestId('content-a')).toBeNull()
    expect(screen.queryByTestId('content-b')).toBeNull()
  })

  it('keep no record for a page’s own data-first list', async () => {
    let tree: MenuTreeStore | null = null
    render(
      <Pages
        onTree={(t) => {
          tree = t
        }}
      />,
    )
    act(() => screen.getByTestId('trigger-a').click())
    await screen.findByTestId('item-a-row')
    await act(async () => {})
    const current = tree as MenuTreeStore | null
    expect(Object.keys(current?.state.popups ?? {})).toHaveLength(1)
  })
})
