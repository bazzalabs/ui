'use client'

import type {
  BreadcrumbNode,
  ItemDef,
  ItemRenderParams,
  NodeDef,
  SubmenuDef,
  SubmenuRenderParams,
} from '@bazza-ui/react/dropdown-menu'
import { DropdownMenu } from '@bazza-ui/react/dropdown-menu'
import { clsx } from 'clsx'
import { ChevronRightIcon } from 'lucide-react'
import * as React from 'react'
import { toast } from 'sonner'
import styles from './index.module.css'

// Label color mapping
const LABEL_COLORS: Record<string, string | undefined> = {
  red: styles.Red,
  orange: styles.Orange,
  yellow: styles.Yellow,
  green: styles.Green,
  blue: styles.Blue,
  purple: styles.Purple,
  pink: styles.Pink,
}

// Label dot component
function LabelDot({ color }: { color: string }) {
  return (
    <div className={clsx(styles.Dot, LABEL_COLORS[color] || styles.Neutral)} />
  )
}

// Label with breadcrumbs for deep search results
function LabelWithBreadcrumbs({
  label,
  breadcrumbs,
}: {
  label: string
  breadcrumbs?: BreadcrumbNode[]
}) {
  return (
    <span className={styles.Label}>
      {breadcrumbs?.map((crumb) => (
        <React.Fragment key={crumb.id ?? crumb.value}>
          <span className={styles.LabelPath}>{crumb.value}</span>
          <ChevronRightIcon />
        </React.Fragment>
      ))}
      <span className={styles.LabelText}>{label}</span>
    </span>
  )
}

// Sample data
const labels = [
  { id: 'bug', name: 'Bug', color: 'red' },
  { id: 'enhancement', name: 'Enhancement', color: 'green' },
  { id: 'feature', name: 'Feature', color: 'blue' },
  { id: 'docs', name: 'Documentation', color: 'purple' },
  { id: 'urgent', name: 'Urgent', color: 'orange' },
  { id: 'low-priority', name: 'Low Priority', color: 'yellow' },
]

const statuses = [
  { id: 'backlog', name: 'Backlog' },
  { id: 'todo', name: 'Todo' },
  { id: 'in-progress', name: 'In Progress' },
  { id: 'done', name: 'Done' },
]

const priorities = [
  { id: 'no-priority', name: 'No priority' },
  { id: 'urgent', name: 'Urgent' },
  { id: 'high', name: 'High' },
  { id: 'medium', name: 'Medium' },
  { id: 'low', name: 'Low' },
]

// Helper to create an item node
function createItemNode(
  id: string,
  label: string,
  icon?: React.ReactNode,
  keywords?: string[],
): ItemDef {
  return {
    kind: 'item',
    id,
    value: label,
    keywords,
    render: ({ props, context }: ItemRenderParams) => {
      return (
        <DropdownMenu.Item
          {...props}
          onSelect={() => toast(`Selected: ${label}`)}
          className={styles.Item}
        >
          {icon && (
            <DropdownMenu.Icon className={styles.Icon}>
              {icon}
            </DropdownMenu.Icon>
          )}
          <LabelWithBreadcrumbs
            label={label}
            breadcrumbs={
              context.isDeepSearchResult ? context.breadcrumbs : undefined
            }
          />
        </DropdownMenu.Item>
      )
    },
  }
}

// Helper to create a submenu node
function createSubmenuNode(
  id: string,
  title: string,
  inputPlaceholder: string,
  childNodes: NodeDef[],
): SubmenuDef {
  return {
    kind: 'submenu',
    id,
    value: title,
    deepSearch: true,
    nodes: childNodes,
    render: ({ props, context, nodes, renderNode }: SubmenuRenderParams) => (
      <DropdownMenu.Submenu>
        <DropdownMenu.SubmenuTrigger
          {...props}
          className={styles.SubmenuTrigger}
        >
          <LabelWithBreadcrumbs
            label={title}
            breadcrumbs={
              context.isDeepSearchResult ? context.breadcrumbs : undefined
            }
          />
          <DropdownMenu.SubmenuTriggerIndicator
            className={styles.SubmenuTriggerIndicator}
          >
            <ChevronRightIcon />
          </DropdownMenu.SubmenuTriggerIndicator>
        </DropdownMenu.SubmenuTrigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner
            className={styles.Positioner}
            sideOffset={-2}
            align="list-start"
          >
            <DropdownMenu.Popup className={styles.Popup}>
              <DropdownMenu.Surface>
                <DropdownMenu.Input
                  placeholder={inputPlaceholder}
                  className={styles.Input}
                />
                <DropdownMenu.List className={styles.List}>
                  {nodes.map((node) => renderNode(node))}
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Submenu>
    ),
  }
}

export default function DropdownMenuDeepSearch() {
  // Build the menu structure
  const content: NodeDef[] = React.useMemo(() => {
    const statusItems = statuses.map((s) =>
      createItemNode(`status-${s.id}`, s.name, undefined, [s.name]),
    )

    const priorityItems = priorities.map((p) =>
      createItemNode(`priority-${p.id}`, p.name, undefined, [p.name]),
    )

    const labelItems: ItemDef[] = labels.map((label) => ({
      kind: 'item',
      id: `label-${label.id}`,
      value: label.name,
      keywords: [label.name, 'label', 'tag'],
      render: ({ props, context }: ItemRenderParams) => (
        <DropdownMenu.Item
          {...props}
          onSelect={() => toast(`Added label: ${label.name}`)}
          className={styles.Item}
        >
          <LabelDot color={label.color} />
          <LabelWithBreadcrumbs
            label={label.name}
            breadcrumbs={
              context.isDeepSearchResult ? context.breadcrumbs : undefined
            }
          />
        </DropdownMenu.Item>
      ),
    }))

    return [
      createSubmenuNode('status', 'Status', 'Search status...', statusItems),
      createSubmenuNode(
        'priority',
        'Priority',
        'Search priority...',
        priorityItems,
      ),
      createSubmenuNode('labels', 'Labels', 'Search labels...', labelItems),
    ]
  }, [])

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={styles.Trigger}>
        Filter
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner
          className={styles.Positioner}
          align="start"
          sideOffset={8}
        >
          <DropdownMenu.Popup className={styles.Popup}>
            <DropdownMenu.Surface
              content={content}
              deepSearch={{ enabled: true, minLength: 2 }}
            >
              <DropdownMenu.Input
                placeholder="Search all..."
                className={styles.Input}
              />

              <DropdownMenu.List className={styles.List}>
                <DeepSearchListContent />
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function DeepSearchListContent() {
  const { nodes, renderNode, isDeepSearching, count, search } =
    DropdownMenu.useDataList()

  return (
    <>
      {isDeepSearching && count > 0 && (
        <div className={styles.SearchStatus}>Searching all menus...</div>
      )}

      {count === 0 && search.length >= 2 ? (
        <div className={styles.Empty}>No matching options</div>
      ) : (
        nodes.map((node) => renderNode(node))
      )}
    </>
  )
}
