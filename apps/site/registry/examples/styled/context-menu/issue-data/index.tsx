'use client'

import type { GroupDef, ItemDef } from '@bazza-ui/react/context-menu'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

// focus-start
const person = (name: string): ItemDef => ({
  kind: 'item',
  value: name,
  onSelect: () => toast(`Assigned to ${name}`),
  render: ({ props }) => <ContextMenu.Item {...props}>{name}</ContextMenu.Item>,
})

const group = (label: string, names: string[]): GroupDef => ({
  kind: 'group',
  id: label,
  label,
  nodes: names.map(person),
  renderLabel: ({ props }) => (
    <ContextMenu.GroupLabel {...props}>{label}</ContextMenu.GroupLabel>
  ),
})

const content = ContextMenu.defineNodes([
  group('You', ['Hana Suzuki']),
  group('Your team', ['Amara Okafor', 'Diego Santos', 'Lena Fischer']),
])

function Items() {
  const { nodes, renderNode } = ContextMenu.useDataList()
  return nodes.map(renderNode)
}

export default function AssigneeMenu() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">No assignee</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface content={content}>
              <ContextMenu.Input placeholder="Find a person..." />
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
