'use client'

import type { GroupDef, ItemDef } from '@bazza-ui/react/dropdown-menu'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

// focus-start
const person = (name: string): ItemDef => ({
  kind: 'item',
  value: name,
  onSelect: () => toast(`Assigned to ${name}`),
  render: ({ props }) => (
    <DropdownMenu.Item {...props}>{name}</DropdownMenu.Item>
  ),
})

const group = (label: string, names: string[]): GroupDef => ({
  kind: 'group',
  id: label,
  label,
  nodes: names.map(person),
  renderLabel: ({ props }) => (
    <DropdownMenu.GroupLabel {...props}>{label}</DropdownMenu.GroupLabel>
  ),
})

const content = DropdownMenu.defineNodes([
  group('You', ['Hana Suzuki']),
  group('Your team', ['Amara Okafor', 'Diego Santos', 'Lena Fischer']),
])

function Items() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return nodes.map(renderNode)
}

export default function AssigneeMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Assign to
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface content={content}>
              <DropdownMenu.Input placeholder="Find a person..." />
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
