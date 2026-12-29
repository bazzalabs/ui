'use client'

import {
  type GroupDef,
  type ItemDef,
  useDataList,
} from '@bazza-ui/react/command-menu'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

// focus-start
const person = (name: string): ItemDef => ({
  kind: 'item',
  value: name,
  onSelect: () => toast(`Assigned to ${name}`),
  render: ({ props }) => <CommandMenu.Item {...props}>{name}</CommandMenu.Item>,
})

const group = (label: string, names: string[]): GroupDef => ({
  kind: 'group',
  id: label,
  label,
  nodes: names.map(person),
  renderLabel: ({ props }) => (
    <CommandMenu.GroupLabel {...props}>{label}</CommandMenu.GroupLabel>
  ),
})

const content = CommandMenu.defineNodes([
  group('You', ['Hana Suzuki']),
  group('Your team', ['Amara Okafor', 'Diego Santos', 'Lena Fischer']),
])

function Items() {
  const { nodes, renderNode } = useDataList()
  return nodes.map(renderNode)
}

export default function AssigneeCommands() {
  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Assign to
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Assign to">
          <CommandMenu.Surface content={content}>
            <CommandMenu.Input placeholder="Find a person..." />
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
