'use client'

import type { ItemDef } from '@bazza-ui/react/context-menu'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

const titles = ['Fix the login page', 'Speed up search', 'Rewrite the intro']

// focus-start
const issues = Array.from(
  { length: 5000 },
  (_, index): ItemDef => ({
    kind: 'item',
    value: `#${index + 1} ${titles[index % titles.length]}`,
    onSelect: () => toast(`Linked #${index + 1}`),
    render: ({ props }) => (
      <ContextMenu.Item {...props}>{props.value}</ContextMenu.Item>
    ),
  }),
)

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
            <ContextMenu.Surface content={issues}>
              <ContextMenu.Input placeholder="Find an issue..." />
              <ContextMenu.List virtualized />
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
// focus-end
