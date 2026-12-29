'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']

export default function IssueMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Edit issue
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          {/* focus-start */}
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.SubpageTrigger targetPageId="assign">
                  Assign to…
                </DropdownMenu.SubpageTrigger>
                <DropdownMenu.Item onSelect={() => toast('Copied the link')}>
                  Copy link
                </DropdownMenu.Item>
                <DropdownMenu.Item onSelect={() => toast('Archived')}>
                  Archive
                </DropdownMenu.Item>
              </DropdownMenu.List>
            </DropdownMenu.Surface>

            <DropdownMenu.Subpage pageId="assign">
              <DropdownMenu.Surface>
                <DropdownMenu.Header>
                  <DropdownMenu.SubpageBack>Back</DropdownMenu.SubpageBack>
                </DropdownMenu.Header>
                <DropdownMenu.Input placeholder="Find a person..." />
                <DropdownMenu.List>
                  {people.map((person) => (
                    <DropdownMenu.Item
                      key={person}
                      onSelect={() => toast(`Assigned to ${person}`)}
                    >
                      {person}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Subpage>
          </DropdownMenu.Popup>
          {/* focus-end */}
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
