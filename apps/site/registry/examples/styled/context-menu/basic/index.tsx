'use client'

import {
  CircleCheckIcon,
  CircleDashedIcon,
  CircleDotIcon,
  LinkIcon,
  PencilIcon,
  TrashIcon,
} from 'lucide-react'
import * as React from 'react'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

const statuses = [
  { value: 'todo', label: 'Todo', icon: CircleDashedIcon },
  { value: 'in-progress', label: 'In progress', icon: CircleDotIcon },
  { value: 'done', label: 'Done', icon: CircleCheckIcon },
]

export default function ContextMenuBasic() {
  const [status, setStatus] = React.useState('in-progress')
  const StatusIcon =
    statuses.find(({ value }) => value === status)?.icon ?? CircleDashedIcon

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center gap-3 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <StatusIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="shrink-0 text-muted-foreground">BZA-42</span>
        <span className="truncate">Search skips archived issues</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.Input hideUntilActive />
              <ContextMenu.List>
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
                              {statuses.map(({ value, label, icon: Icon }) => (
                                <ContextMenu.RadioItem
                                  key={value}
                                  value={value}
                                  closeOnClick
                                >
                                  <span className="flex items-center gap-2">
                                    <ContextMenu.Icon>
                                      <Icon />
                                    </ContextMenu.Icon>
                                    {label}
                                  </span>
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
                <ContextMenu.Separator />
                <ContextMenu.Item onSelect={() => toast('Rename BZA-42')}>
                  <ContextMenu.Icon>
                    <PencilIcon />
                  </ContextMenu.Icon>
                  Rename
                </ContextMenu.Item>
                <ContextMenu.Item onSelect={() => toast('Copied the link')}>
                  <ContextMenu.Icon>
                    <LinkIcon />
                  </ContextMenu.Icon>
                  Copy link
                </ContextMenu.Item>
                <ContextMenu.Separator />
                <ContextMenu.Item onSelect={() => toast('Deleted BZA-42')}>
                  <ContextMenu.Icon>
                    <TrashIcon />
                  </ContextMenu.Icon>
                  Delete
                </ContextMenu.Item>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
