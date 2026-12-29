'use client'

import { ChevronDownIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

const statuses = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'Todo' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'in-review', label: 'In review' },
  { value: 'done', label: 'Done' },
]

export default function StatusSelect() {
  return (
    <Select.Root items={statuses} defaultValue="in-progress">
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
                {statuses.map(({ value }) => (
                  <Select.Item key={value} value={value}>
                    <Select.ItemLabel />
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
