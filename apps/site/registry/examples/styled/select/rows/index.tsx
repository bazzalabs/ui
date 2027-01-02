'use client'

import {
  ChevronDownIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  CircleXIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

const open = [
  { value: 'todo', label: 'Todo', Icon: CircleIcon },
  { value: 'in-progress', label: 'In progress', Icon: CircleDotIcon },
]
const closed = [
  { value: 'done', label: 'Done', Icon: CircleCheckIcon },
  { value: 'cancelled', label: 'Cancelled', Icon: CircleXIcon },
]

export default function StatusSelect() {
  return (
    <Select.Root items={[...open, ...closed]} defaultValue="in-progress">
      <Select.Trigger
        aria-label="Status"
        render={<Button variant="outline" className="w-40 justify-between" />}
      >
        <Select.Value />
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup>
            <Select.Surface>
              <Select.List>
                {/* focus-start */}

                {open.map(({ value, Icon }) => (
                  <Select.Item key={value} value={value}>
                    <span className="flex items-center gap-2">
                      <Icon className="size-4 text-muted-foreground" />
                      <Select.ItemLabel />
                    </span>
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
                <Select.Separator />
                <Select.Group>
                  <Select.GroupLabel>Closed</Select.GroupLabel>
                  {closed.map(({ value, Icon }) => (
                    <Select.Item
                      key={value}
                      value={value}
                      disabled={value === 'cancelled'}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="size-4 text-muted-foreground" />
                        <Select.ItemLabel />
                      </span>
                      <Select.ItemIndicator />
                    </Select.Item>
                  ))}
                </Select.Group>
                {/* focus-end */}
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
