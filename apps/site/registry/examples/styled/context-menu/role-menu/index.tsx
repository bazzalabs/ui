'use client'

import * as React from 'react'
import { ContextMenu } from '@/registry/ui/context-menu'

const roles = [
  { name: 'Admin', can: 'Manages people and billing' },
  { name: 'Member', can: 'Creates and edits issues' },
  { name: 'Guest', can: 'Reads issues and comments' },
]

export default function RoleMenu() {
  const [role, setRole] = React.useState('Member')

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Hana Suzuki</span>
        <span className="shrink-0 text-muted-foreground">{role}</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          {/* focus-start */}
          <ContextMenu.Popup className="transition-[opacity,translate] data-starting-style:-translate-y-2 data-ending-style:-translate-y-2 motion-reduce:translate-none">
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.RadioGroup value={role} onValueChange={setRole}>
                  {roles.map(({ name, can }) => (
                    <ContextMenu.RadioItem
                      key={name}
                      value={name}
                      closeOnClick
                      className="h-auto py-2"
                    >
                      <span className="flex flex-col gap-0.5">
                        {name}
                        <small className="text-xs opacity-60">{can}</small>
                      </span>
                      <ContextMenu.RadioItemIndicator />
                    </ContextMenu.RadioItem>
                  ))}
                </ContextMenu.RadioGroup>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
          {/* focus-end */}
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
