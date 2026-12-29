'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

const roles = [
  { name: 'Admin', can: 'Manages people and billing' },
  { name: 'Member', can: 'Creates and edits issues' },
  { name: 'Guest', can: 'Reads issues and comments' },
]

export default function RoleCommands() {
  const [role, setRole] = React.useState('Member')

  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Role: {role}
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Role">
          <CommandMenu.Surface>
            <CommandMenu.Input placeholder="Pick a role..." />
            <CommandMenu.List>
              {/* focus-start */}
              {roles.map(({ name, can }) => (
                <CommandMenu.Item
                  key={name}
                  value={name}
                  onSelect={() => setRole(name)}
                  className="h-auto py-2"
                >
                  <span className="flex flex-col gap-0.5">
                    {name}
                    <small className="text-xs opacity-60">{can}</small>
                  </span>
                </CommandMenu.Item>
              ))}
              {/* focus-end */}
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
