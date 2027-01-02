'use client'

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
              <CommandMenu.Item onSelect={() => toast('Archived')}>
                Archive
              </CommandMenu.Item>
              {/* focus-start */}
              <CommandMenu.Item
                onSelect={() => toast('Deleted')}
                className="text-red-600 data-highlighted:text-white data-highlighted:before:bg-red-600"
              >
                Delete
              </CommandMenu.Item>
              {/* focus-end */}
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
