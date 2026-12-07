import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import {
  CommandMenu,
  type NodeDef,
  useDataList,
} from '../../../../command-menu/index.js'
import { useMenuTree } from '../../contexts/menu-tree-context.js'
import { useMaybeMenuSurfaceTier } from '../../contexts/surface-tier-context.js'

// A popup's closed pages wake none of its tree's readers as they register,
// change or go: only the popup's page listeners, once per page, as the tree
// woke every reader before (UI-834). A tree of thousands of pages opens
// without waking every subscriber of the tree for each page.

let treeWakes = 0
let pageWakes = 0

/** Counts the tree's notifications and the popup's page notifications. */
function Spy() {
  const tree = useMenuTree()
  const popupId = useMaybeMenuSurfaceTier()?.popupId ?? ''
  React.useLayoutEffect(() => {
    const stopTree = tree.subscribe(() => {
      treeWakes += 1
    })
    const stopPages = tree.subscribePages(popupId, () => {
      pageWakes += 1
    })
    return () => {
      stopTree()
      stopPages()
    }
  }, [tree, popupId])
  return null
}

const page = (id: string): NodeDef => ({
  kind: 'subpage',
  id,
  value: id,
  nodes: [
    {
      kind: 'item',
      value: `${id} leaf`,
      render: ({ props }) => (
        <CommandMenu.Item {...props}>leaf</CommandMenu.Item>
      ),
    },
  ],
  renderTrigger: ({ props }) => (
    <CommandMenu.SubpageTrigger {...props}>{id}</CommandMenu.SubpageTrigger>
  ),
  renderContent: ({ pageId }) => (
    <CommandMenu.Subpage pageId={pageId}>
      <div />
    </CommandMenu.Subpage>
  ),
})

const content = Array.from({ length: 30 }, (_, at) => page(`p${at}`))

function Rows() {
  const { nodes, renderNode } = useDataList()
  return <>{nodes.map(renderNode)}</>
}

function Pages({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, at) => `jsx${at}`).map((pageId) => (
        <CommandMenu.Subpage key={pageId} pageId={pageId}>
          <div />
        </CommandMenu.Subpage>
      ))}
    </>
  )
}

function LatePages() {
  const [count, setCount] = React.useState(0)
  return (
    <>
      <button type="button" onClick={() => setCount((was) => (was ? 0 : 10))}>
        Toggle
      </button>
      <Pages count={count} />
    </>
  )
}

function Menu() {
  return (
    <CommandMenu.Root defaultOpen>
      <CommandMenu.Portal>
        <CommandMenu.Popup aria-label="Commands">
          <Spy />
          <CommandMenu.Surface content={content}>
            <CommandMenu.Input />
            <CommandMenu.List>
              <Rows />
            </CommandMenu.List>
          </CommandMenu.Surface>
          <LatePages />
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

const take = () => {
  const taken = { treeWakes, pageWakes }
  treeWakes = 0
  pageWakes = 0
  return taken
}

describe('a popup’s closed pages', () => {
  it.each([
    ['plain', <Menu key="plain" />],
    [
      'in StrictMode',
      <React.StrictMode key="strict">
        <Menu />
      </React.StrictMode>,
    ],
  ])('%s: wake only the popup’s page listeners, once a page', (_, element) => {
    render(element)
    take()
    act(() => {
      fireEvent.click(screen.getByText('Toggle'))
    })
    const added = take()
    act(() => {
      fireEvent.click(screen.getByText('Toggle'))
    })
    const removed = take()
    // 10 JSX pages a component inside the popup adds, then removes. The
    // tree is told of nothing: the toggle itself changes no tree state.
    expect({ added, removed }).toEqual({
      added: {
        treeWakes: 0,
        pageWakes: element.type === React.StrictMode ? 30 : 10,
      },
      removed: { treeWakes: 0, pageWakes: 10 },
    })
  })
})
