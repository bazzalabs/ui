'use client'

import { type ItemDef, useDataList } from '@bazza-ui/react/command-menu'
import { createVanillaStaticLoader } from '@bazza-ui/react/loaders'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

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
          <CommandMenu.Item {...props}>{name}</CommandMenu.Item>
        ),
      }),
    )
  },
})

export default function AssigneeCommands() {
  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Assign to
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Assign to">
          <CommandMenu.Surface asyncContent={peopleLoader}>
            <CommandMenu.Input placeholder="Find a person..." />
            <CommandMenu.List>
              <Items />
              <CommandMenu.Loading />
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
// focus-end

function Items() {
  const { nodes, renderNode } = useDataList()
  return nodes.map(renderNode)
}

/** Stands in for a request to your server. */
async function fetchPeople() {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  return ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']
}
