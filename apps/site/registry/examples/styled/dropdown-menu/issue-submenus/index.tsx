'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']
const statuses = ['Backlog', 'Todo', 'In progress', 'Done']

export default function IssueMenu() {
  const [status, setStatus] = React.useState('Todo')

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Edit issue
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                <DropdownMenu.Submenu>
                  <DropdownMenu.SubmenuTrigger>
                    Assign to
                  </DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Positioner>
                      <DropdownMenu.Popup>
                        <DropdownMenu.Surface>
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
                      </DropdownMenu.Popup>
                    </DropdownMenu.Positioner>
                  </DropdownMenu.Portal>
                </DropdownMenu.Submenu>
                {/* focus-end */}
                <DropdownMenu.Submenu>
                  <DropdownMenu.SubmenuTrigger>
                    Status
                  </DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Positioner>
                      <DropdownMenu.Popup>
                        <DropdownMenu.Surface>
                          <DropdownMenu.List>
                            <DropdownMenu.RadioGroup
                              value={status}
                              onValueChange={setStatus}
                            >
                              {statuses.map((name) => (
                                <DropdownMenu.RadioItem
                                  key={name}
                                  value={name}
                                  closeOnClick
                                >
                                  {name}
                                  <DropdownMenu.RadioItemIndicator />
                                </DropdownMenu.RadioItem>
                              ))}
                            </DropdownMenu.RadioGroup>
                          </DropdownMenu.List>
                        </DropdownMenu.Surface>
                      </DropdownMenu.Popup>
                    </DropdownMenu.Positioner>
                  </DropdownMenu.Portal>
                </DropdownMenu.Submenu>
                <DropdownMenu.Item onSelect={() => toast('Copied the link')}>
                  Copy link
                </DropdownMenu.Item>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
