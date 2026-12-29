'use client'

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
                <DropdownMenu.Item onSelect={() => toast('Archived')}>
                  Archive
                </DropdownMenu.Item>
                {/* focus-start */}
                <DropdownMenu.Item
                  onSelect={() => toast('Deleted')}
                  className="text-red-600 data-highlighted:text-white data-highlighted:before:bg-red-600"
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
