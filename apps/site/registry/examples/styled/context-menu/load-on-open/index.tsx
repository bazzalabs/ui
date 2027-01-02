'use client'

import type { ItemDef } from '@bazza-ui/react/context-menu'
import { createVanillaStaticLoader } from '@bazza-ui/react/loaders'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

// focus-start
const peopleLoader = createVanillaStaticLoader({
  fetcher: async () => {
    const people = await fetchPeople()
    return people.map(
      (name): ItemDef => ({
        kind: 'item',
        value: name,
        onSelect: () => toast(`Assigned to ${name}`),
        render: ({ props }) => (
          <ContextMenu.Item {...props}>{name}</ContextMenu.Item>
        ),
      }),
    )
  },
})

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
            <ContextMenu.Surface asyncContent={peopleLoader}>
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

function Items() {
  const { nodes, renderNode } = ContextMenu.useDataList()
  return nodes.map(renderNode)
}

/** Stands in for a request to your server. */
async function fetchPeople() {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  return ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']
}
