'use client'

import type { TreeItemDef } from '@bazza-ui/react/context-menu'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

// focus-start
const team = (name: string, nodes: TreeItemDef[] = []): TreeItemDef => ({
  kind: 'tree-item',
  value: name,
  nodes,
  onSelect: () => toast(`Moved to ${name}`),
  render: ({ props, context: { tree } }) => (
    <ContextMenu.TreeItem {...props}>
      {tree && tree.depth > 0 && <ContextMenu.TreeConnector tree={tree} />}
      {name}
    </ContextMenu.TreeItem>
  ),
})

const content = ContextMenu.defineNodes([
  team('Product', [team('Web', [team('Docs')]), team('Mobile')]),
  team('Support'),
])
// focus-end

function Items() {
  const { nodes, renderNode } = ContextMenu.useDataList()
  return nodes.map(renderNode)
}

export default function TeamMenu() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Hana Suzuki</span>
        <span className="shrink-0 text-muted-foreground">Web</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface content={content}>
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
