'use client'

import {
  ArchiveIcon,
  CopyIcon,
  ExternalLinkIcon,
  Trash2Icon,
  UserPlusIcon,
} from 'lucide-react'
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
                {/* focus-start */}
                <ContextMenu.Item
                  value="Assign to me"
                  shortcut="i"
                  onSelect={() => toast('Assigned to you')}
                >
                  <UserPlusIcon className="size-4 text-muted-foreground" />
                  Assign to me
                  <ContextMenu.Shortcut />
                </ContextMenu.Item>
                <ContextMenu.Item
                  value="Duplicate"
                  shortcut="d"
                  onSelect={() => toast('Issue duplicated')}
                >
                  <CopyIcon className="size-4 text-muted-foreground" />
                  Duplicate
                  <ContextMenu.Shortcut />
                </ContextMenu.Item>
                <ContextMenu.LinkItem
                  value="View on GitHub"
                  href="https://github.com/bazzalabs/ui/issues"
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLinkIcon className="size-4 text-muted-foreground" />
                  View on GitHub
                </ContextMenu.LinkItem>
                <ContextMenu.Separator />
                <ContextMenu.Group>
                  <ContextMenu.GroupLabel>Clean up</ContextMenu.GroupLabel>
                  <ContextMenu.Item
                    value="Archive"
                    onSelect={() => toast('Issue archived')}
                  >
                    <ArchiveIcon className="size-4 text-muted-foreground" />
                    Archive
                  </ContextMenu.Item>
                  <ContextMenu.Item value="Delete" disabled>
                    <Trash2Icon className="size-4 text-muted-foreground" />
                    Delete
                  </ContextMenu.Item>
                </ContextMenu.Group>
                {/* focus-end */}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
