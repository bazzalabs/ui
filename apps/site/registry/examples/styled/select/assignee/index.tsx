'use client'

import { ChevronDownIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

// focus-start
const people = [
  { value: null, label: 'No assignee' },
  { value: 'amara', label: 'Amara Okafor' },
  { value: 'diego', label: 'Diego Santos' },
  { value: 'hana', label: 'Hana Suzuki' },
]
// focus-end

export default function AssigneeSelect() {
  return (
    <Select.Root items={people} defaultValue="hana">
      <Select.Trigger
        aria-label="Assignee"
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
                {people.map(({ value, label }) => (
                  <Select.Item key={label} value={value}>
                    <Select.ItemLabel />
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
