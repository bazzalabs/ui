'use client'

import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

export default function IssueRow() {
  return (
    <ContextMenu.Root>
      {/* focus-start */}
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">In progress</span>
      </ContextMenu.Trigger>
      {/* focus-end */}
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.Item
                  value="Duplicate"
                  shortcut="d"
                  onSelect={() => toast('Issue duplicated')}
                >
                  Duplicate
                  <ContextMenu.Shortcut />
                </ContextMenu.Item>
                <ContextMenu.Item
                  value="Copy link"
                  shortcut="c"
                  onSelect={() => toast('Link copied')}
                >
                  Copy link
                  <ContextMenu.Shortcut />
                </ContextMenu.Item>
                <ContextMenu.Separator />
                <ContextMenu.Item
                  value="Archive"
                  onSelect={() => toast('Issue archived')}
                >
                  Archive
                </ContextMenu.Item>
                <ContextMenu.Item
                  value="Delete"
                  onSelect={() => toast('Issue deleted')}
                >
                  Delete
                </ContextMenu.Item>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
