'use client'

import type { ItemDef } from '@bazza-ui/react/dropdown-menu'
import { createVanillaQueryLoader } from '@bazza-ui/react/loaders'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

// focus-start
const issueLoader = createVanillaQueryLoader({
  fetcher: async (query, options) => {
    const titles = await searchIssues(query, options?.signal)
    return titles.map(
      (title): ItemDef => ({
        kind: 'item',
        value: title,
        onSelect: () => toast(`Linked “${title}”`),
        render: ({ props }) => (
          <DropdownMenu.Item {...props}>{title}</DropdownMenu.Item>
        ),
      }),
    )
  },
  debounce: 200,
})

export default function LinkIssueMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Link an issue
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface asyncContent={issueLoader}>
              <DropdownMenu.Input placeholder="Search all issues..." />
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

const issues = [
  'Fix the login page',
  'Login fails with a passkey',
  'Search skips archived issues',
  'Speed up search',
  'Rewrite the intro',
]

/** Stands in for a search on your server. */
async function searchIssues(query: string, _signal?: AbortSignal) {
  await new Promise((resolve) => setTimeout(resolve, 800))
  return issues.filter((title) =>
    title.toLowerCase().includes(query.toLowerCase()),
  )
}
