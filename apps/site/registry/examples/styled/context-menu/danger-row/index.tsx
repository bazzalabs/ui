'use client'

import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

export default function IssueMenu() {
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
              <ContextMenu.List>
                <ContextMenu.Item onSelect={() => toast('Archived')}>
                  Archive
                </ContextMenu.Item>
                {/* focus-start */}
                <ContextMenu.Item
                  onSelect={() => toast('Deleted')}
                  className="text-red-600 data-highlighted:text-white data-highlighted:before:bg-red-600"
                >
                  Delete
                </ContextMenu.Item>
                {/* focus-end */}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
