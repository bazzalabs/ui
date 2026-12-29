'use client'

import type { ItemDef } from '@bazza-ui/react/dropdown-menu'
import { createVanillaStaticLoader } from '@bazza-ui/react/loaders'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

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
          <DropdownMenu.Item {...props}>{name}</DropdownMenu.Item>
        ),
      }),
    )
  },
})

export default function AssigneeMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Assign to
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface asyncContent={peopleLoader}>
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

function Items() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return nodes.map(renderNode)
}

/** Stands in for a request to your server. */
async function fetchPeople() {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  return ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']
}
