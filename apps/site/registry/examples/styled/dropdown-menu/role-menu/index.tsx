'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const roles = [
  { name: 'Admin', can: 'Manages people and billing' },
  { name: 'Member', can: 'Creates and edits issues' },
  { name: 'Guest', can: 'Reads issues and comments' },
]

export default function RoleMenu() {
  const [role, setRole] = React.useState('Member')

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Role: {role}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          {/* focus-start */}
          <DropdownMenu.Popup className="transition-[opacity,translate] data-starting-style:-translate-y-2 data-ending-style:-translate-y-2 motion-reduce:translate-none">
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.RadioGroup value={role} onValueChange={setRole}>
                  {roles.map(({ name, can }) => (
                    <DropdownMenu.RadioItem
                      key={name}
                      value={name}
                      closeOnClick
                      className="h-auto py-2"
                    >
                      <span className="flex flex-col gap-0.5">
                        {name}
                        <small className="text-xs opacity-60">{can}</small>
                      </span>
                      <DropdownMenu.RadioItemIndicator />
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
          {/* focus-end */}
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
