'use client'

import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']

export default function IssueMenu() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">No assignee</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          {/* focus-start */}
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.SubpageTrigger targetPageId="assign">
                  Assign to…
                </ContextMenu.SubpageTrigger>
                <ContextMenu.Item onSelect={() => toast('Copied the link')}>
                  Copy link
                </ContextMenu.Item>
                <ContextMenu.Item onSelect={() => toast('Archived')}>
                  Archive
                </ContextMenu.Item>
              </ContextMenu.List>
            </ContextMenu.Surface>

            <ContextMenu.Subpage pageId="assign">
              <ContextMenu.Surface>
                <ContextMenu.Header>
                  <ContextMenu.SubpageBack>Back</ContextMenu.SubpageBack>
                </ContextMenu.Header>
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
            </ContextMenu.Subpage>
          </ContextMenu.Popup>
          {/* focus-end */}
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
