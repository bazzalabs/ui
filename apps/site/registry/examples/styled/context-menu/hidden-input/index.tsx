'use client'

import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

const actions = [
  'Assign to me',
  'Set a due date',
  'Copy link',
  'Duplicate',
  'Archive',
  'Delete',
]

export default function IssueActionsWithSearch() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">In progress</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              {/* focus-start */}
              <ContextMenu.Input
                hideUntilActive
                placeholder="Search actions…"
              />
              {/* focus-end */}
              <ContextMenu.List>
                {actions.map((action) => (
                  <ContextMenu.Item
                    key={action}
                    value={action}
                    onSelect={() => toast(action)}
                  >
                    {action}
                  </ContextMenu.Item>
                ))}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
