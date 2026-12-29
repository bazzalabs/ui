'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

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
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Issue actions
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              {/* focus-start */}
              <DropdownMenu.Input
                hideUntilActive
                placeholder="Search actions…"
              />
              {/* focus-end */}
              <DropdownMenu.List>
                {actions.map((action) => (
                  <DropdownMenu.Item
                    key={action}
                    value={action}
                    onSelect={() => toast(action)}
                  >
                    {action}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
