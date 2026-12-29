'use client'

import { ChevronDownIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Select } from '@/registry/ui/select'

const priorities = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

export default function PrioritySelect() {
  return (
    <Select.Root items={priorities} defaultValue="medium">
      <Select.Trigger
        aria-label="Priority"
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

                {priorities.map(({ value }) => (
                  <Select.Item
                    key={value}
                    value={value}
                    className={cn(
                      value === 'urgent' &&
                        'text-red-600 data-highlighted:text-white data-highlighted:before:bg-red-600',
                    )}
                  >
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
