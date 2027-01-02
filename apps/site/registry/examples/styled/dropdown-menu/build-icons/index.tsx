'use client'

import { ArchiveIcon, CopyIcon, LinkIcon, Trash2Icon } from 'lucide-react'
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
                <DropdownMenu.Item onSelect={() => toast('Issue duplicated')}>
                  <CopyIcon className="size-4 text-muted-foreground" />
                  Duplicate
                </DropdownMenu.Item>
                <DropdownMenu.Item onSelect={() => toast('Link copied')}>
                  <LinkIcon className="size-4 text-muted-foreground" />
                  Copy link
                </DropdownMenu.Item>
                <DropdownMenu.Separator />
                <DropdownMenu.Group>
                  <DropdownMenu.GroupLabel>Clean up</DropdownMenu.GroupLabel>
                  <DropdownMenu.Item onSelect={() => toast('Issue archived')}>
                    <ArchiveIcon className="size-4 text-muted-foreground" />
                    Archive
                  </DropdownMenu.Item>
                  <DropdownMenu.Item onSelect={() => toast('Issue deleted')}>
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
