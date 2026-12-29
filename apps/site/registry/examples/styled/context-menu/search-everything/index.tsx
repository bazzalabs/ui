'use client'

import type { ItemDef, SubmenuDef } from '@bazza-ui/react/context-menu'
import { toast } from 'sonner'
import { ContextMenu, LabelWithBreadcrumbs } from '@/registry/ui/context-menu'

const statuses = ['Backlog', 'Todo', 'In progress', 'Done']
const priorities = ['Urgent', 'High', 'Medium', 'Low']
const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']

// focus-start
const content = [
  submenu('Status', statuses),
  submenu('Priority', priorities),
  submenu('Assign to', people),
  item('Copy link'),
]

export default function IssueMenu() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">In progress</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface content={content}>
              <ContextMenu.Input placeholder="Change anything..." />
              <ContextMenu.List>
                <Items />
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
// focus-end

function item(name: string): ItemDef {
  return {
    kind: 'item',
    value: name,
    onSelect: () => toast(name),
    render: ({ props, context }) => (
      <ContextMenu.Item {...props}>
        <LabelWithBreadcrumbs
          label={name}
          breadcrumbs={context.isDeepSearchResult ? context.breadcrumbs : []}
        />
      </ContextMenu.Item>
    ),
  }
}

function submenu(name: string, options: string[]): SubmenuDef {
  return {
    kind: 'submenu',
    value: name,
    nodes: options.map(item),
    render: ({ props, nodes }) => (
      <ContextMenu.Submenu>
        <ContextMenu.SubmenuTrigger {...props}>
          {name}
        </ContextMenu.SubmenuTrigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Surface content={nodes}>
                <ContextMenu.List>
                  <Items />
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Submenu>
    ),
  }
}

function Items() {
  const { nodes, renderNode } = ContextMenu.useDataList()
  return nodes.map(renderNode)
}
