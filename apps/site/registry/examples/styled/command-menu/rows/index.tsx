'use client'

import {
  ArchiveIcon,
  CopyIcon,
  ExternalLinkIcon,
  Trash2Icon,
  UserPlusIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

export default function IssueCommands() {
  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Issue actions
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Issue actions">
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              {/* focus-start */}
              <CommandMenu.Item
                value="Assign to me"
                onSelect={() => toast('Assigned to you')}
              >
                <UserPlusIcon className="size-4 text-muted-foreground" />
                Assign to me
              </CommandMenu.Item>
              <CommandMenu.Item
                value="Duplicate"
                onSelect={() => toast('Issue duplicated')}
              >
                <CopyIcon className="size-4 text-muted-foreground" />
                Duplicate
              </CommandMenu.Item>
              <CommandMenu.LinkItem
                value="View on GitHub"
                href="https://github.com/bazzalabs/ui/issues"
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLinkIcon className="size-4 text-muted-foreground" />
                View on GitHub
              </CommandMenu.LinkItem>
              <CommandMenu.Separator />
              <CommandMenu.Group>
                <CommandMenu.GroupLabel>Clean up</CommandMenu.GroupLabel>
                <CommandMenu.Item
                  value="Archive"
                  onSelect={() => toast('Issue archived')}
                >
                  <ArchiveIcon className="size-4 text-muted-foreground" />
                  Archive
                </CommandMenu.Item>
                <CommandMenu.Item value="Delete" disabled>
                  <Trash2Icon className="size-4 text-muted-foreground" />
                  Delete
                </CommandMenu.Item>
              </CommandMenu.Group>
              {/* focus-end */}
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
