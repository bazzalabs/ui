'use client'

import type { ItemDef, SubmenuDef } from '@bazza-ui/react/dropdown-menu'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, LabelWithBreadcrumbs } from '@/registry/ui/dropdown-menu'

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
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Edit issue
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface content={content}>
              <DropdownMenu.Input placeholder="Change anything..." />
              <DropdownMenu.List>
                <Items />
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
// focus-end

function item(name: string): ItemDef {
  return {
    kind: 'item',
    value: name,
    onSelect: () => toast(name),
    render: ({ props, context }) => (
      <DropdownMenu.Item {...props}>
        <LabelWithBreadcrumbs
          label={name}
          breadcrumbs={context.isDeepSearchResult ? context.breadcrumbs : []}
        />
      </DropdownMenu.Item>
    ),
  }
}

function submenu(name: string, options: string[]): SubmenuDef {
  return {
    kind: 'submenu',
    value: name,
    nodes: options.map(item),
    render: ({ props, nodes }) => (
      <DropdownMenu.Submenu>
        <DropdownMenu.SubmenuTrigger {...props}>
          {name}
        </DropdownMenu.SubmenuTrigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface content={nodes}>
                <DropdownMenu.List>
                  <Items />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Submenu>
    ),
  }
}

function Items() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return nodes.map(renderNode)
}
