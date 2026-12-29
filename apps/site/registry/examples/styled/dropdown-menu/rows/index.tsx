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
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

export default function IssueMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Issue actions
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                <DropdownMenu.Item
                  value="Assign to me"
                  shortcut="i"
                  onSelect={() => toast('Assigned to you')}
                >
                  <UserPlusIcon className="size-4 text-muted-foreground" />
                  Assign to me
                  <DropdownMenu.Shortcut />
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  value="Duplicate"
                  shortcut="d"
                  onSelect={() => toast('Issue duplicated')}
                >
                  <CopyIcon className="size-4 text-muted-foreground" />
                  Duplicate
                  <DropdownMenu.Shortcut />
                </DropdownMenu.Item>
                <DropdownMenu.LinkItem
                  value="View on GitHub"
                  href="https://github.com/bazzalabs/ui/issues"
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLinkIcon className="size-4 text-muted-foreground" />
                  View on GitHub
                </DropdownMenu.LinkItem>
                <DropdownMenu.Separator />
                <DropdownMenu.Group>
                  <DropdownMenu.GroupLabel>Clean up</DropdownMenu.GroupLabel>
                  <DropdownMenu.Item
                    value="Archive"
                    onSelect={() => toast('Issue archived')}
                  >
                    <ArchiveIcon className="size-4 text-muted-foreground" />
                    Archive
                  </DropdownMenu.Item>
                  <DropdownMenu.Item value="Delete" disabled>
                    <Trash2Icon className="size-4 text-muted-foreground" />
                    Delete
                  </DropdownMenu.Item>
                </DropdownMenu.Group>
                {/* focus-end */}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
