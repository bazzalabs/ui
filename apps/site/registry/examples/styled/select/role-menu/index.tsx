'use client'

import { ChevronDownIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

const roles = [
  { value: 'admin', label: 'Admin', can: 'Manages people and billing' },
  { value: 'member', label: 'Member', can: 'Creates and edits issues' },
  { value: 'guest', label: 'Guest', can: 'Reads issues and comments' },
]

export default function RoleSelect() {
  return (
    <Select.Root items={roles} defaultValue="member">
      <Select.Trigger
        aria-label="Role"
        render={<Button variant="outline" className="w-40 justify-between" />}
      >
        <Select.Value />
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false}>
          <Select.Popup className="transition-[opacity,translate] data-starting-style:-translate-y-2 data-ending-style:-translate-y-2 motion-reduce:translate-none">
            <Select.Surface>
              <Select.List>
                {/* focus-start */}

                {roles.map(({ value, can }) => (
                  <Select.Item
                    key={value}
                    value={value}
                    className="h-auto py-2"
                  >
                    <span className="flex flex-col gap-0.5">
                      <Select.ItemLabel />
                      <small className="text-xs opacity-60">{can}</small>
                    </span>
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
                {/* focus-end */}
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
