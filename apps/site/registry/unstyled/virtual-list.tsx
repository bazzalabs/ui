'use client'

import {
  type DisplayNode,
  DropdownMenu,
  isDisplayCheckboxGroupNode,
  isDisplayGroupNode,
  isDisplayRadioGroupNode,
  isDisplaySeparatorNode,
  useSurfaceContext,
} from '@bazza-ui/react/dropdown-menu'
import { useVirtualizer } from '@tanstack/react-virtual'
import * as React from 'react'
import styles from './index.module.css'
import { Spinner } from './spinner'

/** A list of the menu's `content` that renders only the rows you can see. */
export function VirtualList({ children }: { children?: React.ReactNode }) {
  const [list, setList] = React.useState<HTMLElement | null>(null)

  return (
    <DropdownMenu.List ref={setList} className={styles.List}>
      {children}
      <VirtualRows list={list} />
      <DropdownMenu.Loading className={styles.Loading}>
        <Spinner />
      </DropdownMenu.Loading>
      <DropdownMenu.Empty className={styles.Empty}>
        No matching options.
      </DropdownMenu.Empty>
    </DropdownMenu.List>
  )
}

function VirtualRows({ list }: { list: HTMLElement | null }) {
  const { store } = useSurfaceContext()
  const { nodes, renderNode, search } = DropdownMenu.useDataList()
  const rows = React.useMemo(
    () => toRows(nodes, renderNode),
    [nodes, renderNode],
  )
  const container = React.useRef<HTMLDivElement>(null)

  // A new function would make it measure every row again.
  const getItemKey = React.useCallback(
    (index: number) => rows[index]?.key ?? index,
    [rows],
  )
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => list,
    getItemKey,
    estimateSize: (index) => rows[index]?.height ?? 32,
    // What the list has above these rows
    scrollMargin: container.current?.offsetTop ?? 0,
    scrollPaddingStart: 4,
    scrollPaddingEnd: 4,
    overscan: 5,
    useFlushSync: false,
  })

  // The arrow keys go through every row, so the menu needs to know them all.
  React.useEffect(() => {
    store.setVirtualized(true)
    store.setVirtualItems(rows.flatMap(({ item }) => item ?? []))
    return () => {
      store.setVirtualized(false)
      store.setVirtualItems([])
    }
  }, [store, rows])

  // Scrolls to the row the keyboard moved to, which may not be rendered yet.
  React.useEffect(() => {
    store.setOnHighlightChange((id, _index, { reason }) => {
      const index = rows.findIndex(({ item }) => item && item.value === id)
      if (reason === 'keyboard' && index >= 0)
        queueMicrotask(() => virtualizer.scrollToIndex(index))
    })
    return () => store.setOnHighlightChange(undefined)
  }, [store, rows, virtualizer])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new search starts at the top
  React.useLayoutEffect(() => {
    virtualizer.scrollToOffset(0)
  }, [search, virtualizer])

  return (
    <div
      ref={container}
      style={{ position: 'relative', height: virtualizer.getTotalSize() }}
    >
      {virtualizer.getVirtualItems().map(({ key, index, start }) => (
        <div
          key={key}
          ref={virtualizer.measureElement}
          data-index={index}
          style={{
            position: 'absolute',
            top: 0,
            width: '100%',
            transform: `translateY(${start - virtualizer.options.scrollMargin}px)`,
          }}
        >
          {rows[index]?.render()}
        </div>
      ))}
    </div>
  )
}

interface Row {
  key: string
  height: number
  /** What the arrow keys can go to. A label or a separator isn't. */
  item?: { value: string; disabled: boolean; keywords?: string[] }
  render: () => React.ReactNode
}

/** The rows of the list: a group is its label, then its own rows. */
function toRows(
  nodes: DisplayNode[],
  renderNode: (node: DisplayNode) => React.ReactNode,
): Row[] {
  return nodes.flatMap((node): Row[] => {
    const { id } = node.node
    if (isDisplaySeparatorNode(node))
      return [{ key: id, height: 9, render: () => renderNode(node) }]

    if (
      !isDisplayGroupNode(node) &&
      !isDisplayRadioGroupNode(node) &&
      !isDisplayCheckboxGroupNode(node)
    ) {
      const { disabled = false, keywords } = node.node.def
      const item = { value: id, disabled, keywords }
      return [{ key: id, height: 32, item, render: () => renderNode(node) }]
    }

    const inGroup = (row: Row): Row => ({
      ...row,
      render: () => (
        <DropdownMenu.GroupValue groupId={id}>
          {isDisplayRadioGroupNode(node) ? (
            <DropdownMenu.RadioGroupValue
              value={node.node.def.value}
              onValueChange={node.node.def.onValueChange}
              disabled={node.node.def.disabled ?? false}
            >
              {row.render()}
            </DropdownMenu.RadioGroupValue>
          ) : (
            row.render()
          )}
        </DropdownMenu.GroupValue>
      ),
    })
    const { label, renderLabel } = node.node.def
    const props = { id: `${id}-label` }
    const labelRow: Row = {
      key: props.id,
      height: 28,
      render: () =>
        renderLabel ? (
          // Each kind of group has its own type for what `renderLabel` takes.
          renderLabel({
            node: node.node,
            props,
            context: { ...node.context, ...node.node.def, label },
          } as never)
        ) : (
          <DropdownMenu.GroupLabel {...props} className={styles.GroupLabel}>
            {label}
          </DropdownMenu.GroupLabel>
        ),
    }
    return [
      ...(label || renderLabel ? [labelRow] : []),
      ...toRows(node.items, renderNode),
    ].map(inGroup)
  })
}
