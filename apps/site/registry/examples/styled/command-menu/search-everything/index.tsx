'use client'

import {
  type ItemDef,
  type SubpageDef,
  useDataList,
} from '@bazza-ui/react/command-menu'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu, LabelWithBreadcrumbs } from '@/registry/ui/command-menu'

const statuses = ['Backlog', 'Todo', 'In progress', 'Done']
const priorities = ['Urgent', 'High', 'Medium', 'Low']
const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']

// focus-start
const content = [
  subpage('Status', statuses),
  subpage('Priority', priorities),
  subpage('Assign to', people),
  item('Copy link'),
]

export default function IssueCommands() {
  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Edit issue
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Edit issue">
          <CommandMenu.Surface content={content}>
            <CommandMenu.Input placeholder="Change anything..." />
            <CommandMenu.List>
              <Items />
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
// focus-end

function item(name: string): ItemDef {
  return {
    kind: 'item',
    value: name,
    onSelect: () => toast(name),
    render: ({ props, context }) => (
      <CommandMenu.Item {...props}>
        <LabelWithBreadcrumbs
          label={name}
          breadcrumbs={context.isDeepSearchResult ? context.breadcrumbs : []}
        />
      </CommandMenu.Item>
    ),
  }
}

function subpage(name: string, options: string[]): SubpageDef {
  return {
    kind: 'subpage',
    value: name,
    nodes: options.map(item),
    renderTrigger: ({ props }) => (
      <CommandMenu.SubpageTrigger {...props}>
        {name}…
      </CommandMenu.SubpageTrigger>
    ),
    renderContent: ({ pageId, nodes, renderNode }) => (
      <CommandMenu.Subpage pageId={pageId}>
        <CommandMenu.Surface>
          <CommandMenu.Header>
            <CommandMenu.SubpageBack />
          </CommandMenu.Header>
          <CommandMenu.Input placeholder={`${name}...`} />
          <CommandMenu.List>
            {nodes.map(renderNode)}
            <CommandMenu.Empty />
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Subpage>
    ),
  }
}

function Items() {
  const { nodes, renderNode } = useDataList()
  return nodes.map(renderNode)
}
