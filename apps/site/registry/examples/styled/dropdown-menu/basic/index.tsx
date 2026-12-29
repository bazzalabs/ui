'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

export default function IssueActions() {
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
                  value="Duplicate"
                  shortcut="d"
                  onSelect={() => toast('Issue duplicated')}
                >
                  Duplicate
                  <DropdownMenu.Shortcut />
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  value="Copy link"
                  shortcut="c"
                  onSelect={() => toast('Link copied')}
                >
                  Copy link
                  <DropdownMenu.Shortcut />
                </DropdownMenu.Item>
                <DropdownMenu.Separator />
                <DropdownMenu.Item
                  value="Archive"
                  onSelect={() => toast('Issue archived')}
                >
                  Archive
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  value="Delete"
                  onSelect={() => toast('Issue deleted')}
                >
                  Delete
                </DropdownMenu.Item>
                {/* focus-end */}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
