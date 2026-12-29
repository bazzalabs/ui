'use client'

import { ScrollArea } from '@base-ui/react/scroll-area'
import {
  type DisplayNode,
  type DropdownMenuVirtualItem,
  isDisplayCheckboxGroupNode,
  isDisplayGroupNode,
  isDisplayRadioGroupNode,
  isDisplayRowNode,
  isDisplaySeparatorNode,
  DropdownMenu as Primitive,
  type RadioGroupDef,
  useSurfaceContext,
} from '@bazza-ui/react/dropdown-menu'
import { useVirtualizer } from '@tanstack/react-virtual'
import * as React from 'react'
import { useCallback, useEffect, useMemo, useRef } from 'react'

// The app's bundler fills it in; the app's types may not know it.
declare const process: { env: { NODE_ENV?: string } }

/**
 * Converts DisplayNode[] to VirtualItem[] for store pre-registration.
 * This enables keyboard navigation (Home/End) to work correctly with virtualization
 * by letting the store know about ALL items, not just mounted ones.
 */
function displayNodesToVirtualItems(
  nodes: DisplayNode[],
): DropdownMenuVirtualItem[] {
  const items: DropdownMenuVirtualItem[] = []

  for (const displayNode of nodes) {
    if (isDisplayGroupNode(displayNode)) {
      // Extract items from group
      for (const item of displayNode.items) {
        if (item.node.id) {
          items.push({
            value: item.node.id,
            disabled: item.node.def.disabled ?? false,
            keywords: item.node.def.keywords,
          })
        }
      }
    } else if (isDisplayRadioGroupNode(displayNode)) {
      // Extract items from radio group
      for (const item of displayNode.items) {
        if (item.node.id) {
          items.push({
            value: item.node.id,
            disabled: item.node.def.disabled ?? false,
            keywords: item.node.def.keywords,
          })
        }
      }
    } else if (isDisplayCheckboxGroupNode(displayNode)) {
      for (const item of displayNode.items) {
        if (item.node.id) {
          items.push({
            value: item.node.id,
            disabled: item.node.def.disabled ?? false,
            keywords: item.node.def.keywords,
          })
        }
      }
    } else if (isDisplaySeparatorNode(displayNode)) {
      // Skip separators - they're not navigable
    } else {
      // Row node (item, checkbox item, submenu)
      if (displayNode.node.id) {
        items.push({
          value: displayNode.node.id,
          disabled: displayNode.node.def.disabled ?? false,
          keywords: displayNode.node.def.keywords,
        })
      }
    }
  }

  return items
}

interface VirtualizedListContentProps {
  /** The part's name, for its warnings, as in `DropdownMenu.List`. */
  name: string
  maxHeight: number
  estimateSize: number
  overscan: number
  viewportClassName: string
  /** The menu's own parts, for the rows that aren't in the data. */
  GroupLabel: React.ComponentType<{ id: string; children: React.ReactNode }>
  loading: React.ReactNode
  empty: React.ReactNode
}

type NodeRowPositional = {
  first?: boolean
  last?: boolean
  firstInGroup?: boolean
  lastInGroup?: boolean
}

type VirtualizedContentRow =
  | {
      kind: 'node'
      key: string
      node: DisplayNode
      groupId?: string
      positional?: NodeRowPositional
      radioGroup?: RadioGroupDef
    }
  | {
      kind: 'group-label'
      key: string
      groupId: string
      firstGroup: boolean
      lastGroup: boolean
      firstRow: boolean
      lastRow: boolean
      element: React.ReactNode
    }
  | { kind: 'separator'; key: string; node: DisplayNode }
  | {
      kind: 'loading'
      key: '__loading__'
    }
  | {
      kind: 'empty'
      key: '__empty__'
    }

/**
 * The rows of a `List` with `virtualized`: only the visible ones are in the page.
 * Goes inside the menu's `List`, whose data it reads.
 */
export function VirtualizedListContent({
  name,
  maxHeight,
  estimateSize,
  overscan,
  viewportClassName,
  GroupLabel,
  loading,
  empty,
}: VirtualizedListContentProps) {
  const state = Primitive.useDataList()
  const { nodes, renderNode, count, async: asyncState } = state
  const { store } = useSurfaceContext()
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const shouldShowLoadingRow = asyncState.isInitialLoading
  const shouldShowEmptyRow = !asyncState.isInitialLoading && count === 0

  const { rows: virtualizedRows, rowIndexByItemId } = useMemo(() => {
    const rows: VirtualizedContentRow[] = []
    const rowIndexByItemId = new Map<string, number>()

    const groupNodes = nodes.filter(
      (n) =>
        isDisplayGroupNode(n) ||
        isDisplayRadioGroupNode(n) ||
        isDisplayCheckboxGroupNode(n),
    )
    const firstGroupNode = groupNodes[0]
    const lastGroupNode = groupNodes[groupNodes.length - 1]

    const pushNodeRow = (
      row: Extract<VirtualizedContentRow, { kind: 'node' }>,
    ) => {
      if (isDisplayRowNode(row.node) && row.node.node.id) {
        rowIndexByItemId.set(row.node.node.id, rows.length)
      }
      rows.push(row)
    }

    for (const node of nodes) {
      if (isDisplayGroupNode(node)) {
        const group = node.node.def
        if (process.env.NODE_ENV !== 'production' && group.render) {
          console.warn(
            `[${name} virtualized] group "${group.id}" has a container render function; it is ignored in virtualized lists. Use renderLabel instead.`,
          )
        }
        if (group.label || group.renderLabel) {
          const labelId = `${group.id}-label`
          rows.push({
            kind: 'group-label',
            key: `group-label-${group.id}`,
            groupId: group.id,
            firstGroup: node === firstGroupNode,
            lastGroup: node === lastGroupNode,
            firstRow: rows.length === 0,
            lastRow: false,
            element: group.renderLabel ? (
              group.renderLabel({
                node: node.node,
                props: { id: labelId },
                context: { ...node.context, label: group.label },
              })
            ) : (
              <GroupLabel id={labelId}>{group.label}</GroupLabel>
            ),
          })
        }
        node.items.forEach((item, i) => {
          pushNodeRow({
            kind: 'node',
            key: getNodeKey(item),
            node: item,
            groupId: group.id,
            positional: {
              firstInGroup: i === 0,
              lastInGroup: i === node.items.length - 1,
            },
          })
        })
      } else if (isDisplayRadioGroupNode(node)) {
        const radioGroup = node.node.def
        if (process.env.NODE_ENV !== 'production' && radioGroup.render) {
          console.warn(
            `[${name} virtualized] radio group "${radioGroup.id}" has a container render function; it is ignored in virtualized lists. Use renderLabel instead.`,
          )
        }
        if (radioGroup.label || radioGroup.renderLabel) {
          const labelId = `${radioGroup.id}-label`
          rows.push({
            kind: 'group-label',
            key: `group-label-${radioGroup.id}`,
            groupId: radioGroup.id,
            firstGroup: node === firstGroupNode,
            lastGroup: node === lastGroupNode,
            firstRow: rows.length === 0,
            lastRow: false,
            element: radioGroup.renderLabel ? (
              radioGroup.renderLabel({
                node: node.node,
                props: { id: labelId },
                context: {
                  ...node.context,
                  label: radioGroup.label,
                  value: radioGroup.value,
                  disabled: radioGroup.disabled ?? false,
                },
              })
            ) : (
              <GroupLabel id={labelId}>{radioGroup.label}</GroupLabel>
            ),
          })
        }
        node.items.forEach((item, i) => {
          pushNodeRow({
            kind: 'node',
            key: getNodeKey(item),
            node: item,
            groupId: radioGroup.id,
            positional: {
              firstInGroup: i === 0,
              lastInGroup: i === node.items.length - 1,
            },
            radioGroup,
          })
        })
      } else if (isDisplayCheckboxGroupNode(node)) {
        const checkboxGroup = node.node.def
        if (process.env.NODE_ENV !== 'production' && checkboxGroup.render) {
          console.warn(
            `[${name} virtualized] checkbox group "${checkboxGroup.id}" has a container render function; it is ignored in virtualized lists. Use renderLabel instead.`,
          )
        }
        if (checkboxGroup.label || checkboxGroup.renderLabel) {
          const labelId = `${checkboxGroup.id}-label`
          rows.push({
            kind: 'group-label',
            key: `group-label-${checkboxGroup.id}`,
            groupId: checkboxGroup.id,
            firstGroup: node === firstGroupNode,
            lastGroup: node === lastGroupNode,
            firstRow: rows.length === 0,
            lastRow: false,
            element: checkboxGroup.renderLabel ? (
              checkboxGroup.renderLabel({
                node: node.node,
                props: { id: labelId },
                context: {
                  ...node.context,
                  label: checkboxGroup.label,
                  value: checkboxGroup.value,
                  disabled: checkboxGroup.disabled ?? false,
                },
              })
            ) : (
              <GroupLabel id={labelId}>{checkboxGroup.label}</GroupLabel>
            ),
          })
        }
        node.items.forEach((item, i) => {
          pushNodeRow({
            kind: 'node',
            key: getNodeKey(item),
            node: item,
            groupId: checkboxGroup.id,
            positional: {
              firstInGroup: i === 0,
              lastInGroup: i === node.items.length - 1,
            },
          })
        })
      } else if (isDisplaySeparatorNode(node)) {
        rows.push({ kind: 'separator', key: getNodeKey(node), node })
      } else {
        pushNodeRow({ kind: 'node', key: getNodeKey(node), node })
      }
    }

    const nodeRows = rows.filter(
      (r): r is Extract<VirtualizedContentRow, { kind: 'node' }> =>
        r.kind === 'node',
    )
    const firstNodeRow = nodeRows[0]
    const lastNodeRow = nodeRows[nodeRows.length - 1]
    if (firstNodeRow) {
      firstNodeRow.positional = { ...firstNodeRow.positional, first: true }
    }
    if (lastNodeRow) {
      lastNodeRow.positional = { ...lastNodeRow.positional, last: true }
    }

    // A group with no rendered items leaves its label as the trailing row.
    const finalRow = rows[rows.length - 1]
    if (finalRow?.kind === 'group-label') {
      finalRow.lastRow = true
    }

    if (shouldShowLoadingRow) {
      rows.push({ kind: 'loading', key: '__loading__' })
    } else if (shouldShowEmptyRow) {
      rows.push({ kind: 'empty', key: '__empty__' })
    }

    return { rows, rowIndexByItemId }
  }, [name, GroupLabel, nodes, shouldShowLoadingRow, shouldShowEmptyRow])

  // Create stable key function
  const getItemKey = useCallback(
    (index: number) => {
      const row = virtualizedRows[index]
      if (!row) return index
      return row.key
    },
    [virtualizedRows],
  )

  const virtualizerEnabled = useMemo(
    () => virtualizedRows.length > 0,
    [virtualizedRows.length],
  )

  // Create virtualizer
  // Disable flushSync to avoid "flushSync was called from inside a lifecycle method" warning
  // when the list re-renders during search/filtering. This is recommended for React 19+ compatibility.
  const virtualizer = useVirtualizer({
    enabled: virtualizerEnabled,
    count: virtualizedRows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: (index) => {
      const row = virtualizedRows[index]
      if (!row) return estimateSize
      if (row.kind === 'group-label') return 28
      if (row.kind === 'separator') return 9
      return estimateSize
    },
    getItemKey,
    overscan,
    useFlushSync: false,
  })

  const virtualItems = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()
  const previousSearchRef = useRef(state.search)

  React.useLayoutEffect(() => {
    if (previousSearchRef.current === state.search) {
      return
    }

    previousSearchRef.current = state.search

    if (!store.context.resetScrollOnSearch) return
    virtualizer.scrollToOffset(0)
  }, [store, state.search, virtualizer])

  // Convert display nodes to VirtualItem[] for store pre-registration
  const storeVirtualItems = useMemo(
    () => displayNodesToVirtualItems(nodes),
    [nodes],
  )

  // Register virtualization with store - this enables proper Home/End navigation
  // by letting the store know about ALL items (not just mounted ones)
  useEffect(() => {
    store.setVirtualized(true)
    store.setVirtualItems(storeVirtualItems)

    return () => {
      // Cleanup when unmounted
      store.setVirtualized(false)
      store.setVirtualItems([])
    }
  }, [store, storeVirtualItems])

  // Create stable callback for highlight changes to sync virtualizer scroll
  const handleHighlightChange = useCallback(
    (id: string | null, index: number, details: { reason: string }) => {
      // Only scroll for keyboard navigation, not pointer (pointer scrolls naturally)
      // Also check for valid item (index >= 0) and non-null id
      if (id !== null && index >= 0 && details.reason === 'keyboard') {
        const rowIndex = rowIndexByItemId.get(id)
        if (rowIndex === undefined) return
        // Use queueMicrotask to avoid "flushSync" warnings from virtualizer
        queueMicrotask(() => {
          virtualizer.scrollToIndex(rowIndex, { align: 'auto' })
        })
      }
    },
    [virtualizer, rowIndexByItemId],
  )

  // Wire up onHighlightChange callback for scroll sync
  // This is the proper store contract for virtualization (instead of useEffect on highlightedId)
  useEffect(() => {
    store.setOnHighlightChange(handleHighlightChange)
    return () => store.setOnHighlightChange(undefined)
  }, [store, handleHighlightChange])

  // Register list ref with store for scroll behavior
  useEffect(() => {
    store.setListRef(scrollContainerRef as React.RefObject<HTMLElement | null>)
  }, [store])

  return (
    <ScrollArea.Viewport
      ref={scrollContainerRef}
      className={viewportClassName}
      style={{ maxHeight: `${maxHeight}px` }}
    >
      <ScrollArea.Content
        style={{
          height: virtualizerEnabled ? `${totalSize}px` : '100%',
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualItems.map((virtualItem) => {
          const row = virtualizedRows[virtualItem.index]
          if (!row) return null

          let content: React.ReactNode

          if (row.kind === 'node') {
            content = renderNode(row.node)
            if (row.radioGroup) {
              content = (
                <Primitive.RadioGroupValue
                  value={row.radioGroup.value}
                  onValueChange={row.radioGroup.onValueChange}
                  disabled={row.radioGroup.disabled ?? false}
                >
                  {content}
                </Primitive.RadioGroupValue>
              )
            }
            if (row.groupId || row.positional) {
              content = (
                <Primitive.GroupValue
                  groupId={row.groupId}
                  positional={row.positional}
                >
                  {content}
                </Primitive.GroupValue>
              )
            }
          } else if (row.kind === 'group-label') {
            content = (
              <Primitive.GroupValue
                groupId={row.groupId}
                positional={{
                  first: row.firstRow,
                  last: row.lastRow,
                  firstGroup: row.firstGroup,
                  lastGroup: row.lastGroup,
                }}
              >
                {row.element}
              </Primitive.GroupValue>
            )
          } else if (row.kind === 'separator') {
            content = renderNode(row.node)
          } else if (row.kind === 'loading') {
            content = loading
          } else {
            content = empty
          }

          return (
            <div
              key={virtualItem.key}
              data-index={virtualItem.index}
              ref={virtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualItem.start}px)`,
              }}
            >
              {content}
            </div>
          )
        })}
      </ScrollArea.Content>
    </ScrollArea.Viewport>
  )
}

/** Return a display node's canonical resolved identity. */
function getNodeKey(displayNode: DisplayNode): string {
  return displayNode.node.id
}
