'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Omar Haddad']

export default function IssueCommands() {
  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Issue commands
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Issue commands">
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              {/* focus-start */}
              <CommandMenu.SubpageTrigger
                value="Assign to"
                targetPageId="assign"
              >
                Assign to…
              </CommandMenu.SubpageTrigger>
              {/* focus-end */}
              <CommandMenu.Item
                value="Duplicate"
                onSelect={() => toast('Issue duplicated')}
              >
                Duplicate
              </CommandMenu.Item>
              <CommandMenu.Item
                value="Archive"
                onSelect={() => toast('Issue archived')}
              >
                Archive
              </CommandMenu.Item>
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
          <CommandMenu.Subpage pageId="assign">
            <CommandMenu.Surface>
              <CommandMenu.Header>
                <CommandMenu.SubpageBack />
              </CommandMenu.Header>
              <CommandMenu.Input placeholder="Find a person..." />
              <CommandMenu.List>
                {people.map((name) => (
                  <CommandMenu.Item
                    key={name}
                    value={name}
                    onSelect={() => toast(`Assigned to ${name}`)}
                  >
                    {name}
                  </CommandMenu.Item>
                ))}
                <CommandMenu.Empty />
              </CommandMenu.List>
            </CommandMenu.Surface>
          </CommandMenu.Subpage>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
