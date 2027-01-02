'use client'

import { type ItemDef, useDataList } from '@bazza-ui/react/command-menu'
import { createVanillaQueryLoader } from '@bazza-ui/react/loaders'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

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
          <CommandMenu.Item {...props}>{title}</CommandMenu.Item>
        ),
      }),
    )
  },
  debounce: 200,
})

export default function LinkIssueCommands() {
  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Link an issue
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Link an issue">
          <CommandMenu.Surface asyncContent={issueLoader}>
            <CommandMenu.Input placeholder="Search all issues..." />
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
