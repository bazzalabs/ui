'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']
const statuses = ['Backlog', 'Todo', 'In progress', 'Done']

export default function IssueMenu() {
  const [status, setStatus] = React.useState('Todo')

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">{status}</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                {/* focus-start */}
                <ContextMenu.Submenu>
                  <ContextMenu.SubmenuTrigger>
                    Assign to
                  </ContextMenu.SubmenuTrigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Positioner>
                      <ContextMenu.Popup>
                        <ContextMenu.Surface>
                          <ContextMenu.Input placeholder="Find a person..." />
                          <ContextMenu.List>
                            {people.map((person) => (
                              <ContextMenu.Item
                                key={person}
                                onSelect={() => toast(`Assigned to ${person}`)}
                              >
                                {person}
                              </ContextMenu.Item>
                            ))}
                          </ContextMenu.List>
                        </ContextMenu.Surface>
                      </ContextMenu.Popup>
                    </ContextMenu.Positioner>
                  </ContextMenu.Portal>
                </ContextMenu.Submenu>
                {/* focus-end */}
                <ContextMenu.Submenu>
                  <ContextMenu.SubmenuTrigger>
                    Status
                  </ContextMenu.SubmenuTrigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Positioner>
                      <ContextMenu.Popup>
                        <ContextMenu.Surface>
                          <ContextMenu.List>
                            <ContextMenu.RadioGroup
                              value={status}
                              onValueChange={setStatus}
                            >
                              {statuses.map((name) => (
                                <ContextMenu.RadioItem
                                  key={name}
                                  value={name}
                                  closeOnClick
                                >
                                  {name}
                                  <ContextMenu.RadioItemIndicator />
                                </ContextMenu.RadioItem>
                              ))}
                            </ContextMenu.RadioGroup>
                          </ContextMenu.List>
                        </ContextMenu.Surface>
                      </ContextMenu.Popup>
                    </ContextMenu.Positioner>
                  </ContextMenu.Portal>
                </ContextMenu.Submenu>
                <ContextMenu.Item onSelect={() => toast('Copied the link')}>
                  Copy link
                </ContextMenu.Item>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
