'use client'

import type { ItemDef } from '@bazza-ui/react/context-menu'
import { createVanillaQueryLoader } from '@bazza-ui/react/loaders'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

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
          <ContextMenu.Item {...props}>{title}</ContextMenu.Item>
        ),
      }),
    )
  },
  debounce: 200,
})

export default function LinkIssueMenu() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">No links</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface asyncContent={issueLoader}>
              <ContextMenu.Input placeholder="Search all issues..." />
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
