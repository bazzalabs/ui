'use client'

import type { TreeItemDef } from '@bazza-ui/react/dropdown-menu'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

// focus-start
const team = (name: string, nodes: TreeItemDef[] = []): TreeItemDef => ({
  kind: 'tree-item',
  value: name,
  nodes,
  onSelect: () => toast(`Moved to ${name}`),
  render: ({ props, context: { tree } }) => (
    <DropdownMenu.TreeItem {...props}>
      {tree && tree.depth > 0 && <DropdownMenu.TreeConnector tree={tree} />}
      {name}
    </DropdownMenu.TreeItem>
  ),
})

const content = DropdownMenu.defineNodes([
  team('Product', [team('Web', [team('Docs')]), team('Mobile')]),
  team('Support'),
])
// focus-end

function Items() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return nodes.map(renderNode)
}

export default function TeamMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Move to team
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface content={content}>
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
