'use client'

import {
  ArchiveIcon,
  CopyIcon,
  LinkIcon,
  Trash2Icon,
  UserPlusIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']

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
              {/* focus-start */}
              <DropdownMenu.Input placeholder="Find an action..." />
              {/* focus-end */}
              <DropdownMenu.List>
                <DropdownMenu.Submenu>
                  <DropdownMenu.SubmenuTrigger>
                    <span className="flex items-center gap-2">
                      <UserPlusIcon className="size-4 text-muted-foreground" />
                      Assign to
                    </span>
                  </DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Positioner>
                      <DropdownMenu.Popup>
                        <DropdownMenu.Surface>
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
                      </DropdownMenu.Popup>
                    </DropdownMenu.Positioner>
                  </DropdownMenu.Portal>
                </DropdownMenu.Submenu>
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
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
