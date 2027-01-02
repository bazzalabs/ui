'use client'

import { cn } from '@/lib/utils'
import { Combobox } from '@/registry/ui/combobox'

const priorities = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

export default function PriorityCombobox() {
  return (
    <Combobox.Root items={priorities} defaultValue="medium">
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Priority" />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface>
              <Combobox.List>
                {/* focus-start */}

                {priorities.map(({ value }) => (
                  <Combobox.Item
                    key={value}
                    value={value}
                    className={cn(
                      value === 'urgent' &&
                        'text-red-600 data-highlighted:text-white data-highlighted:before:bg-red-600',
                    )}
                  >
                    <Combobox.ItemLabel />
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
                {/* focus-end */}
                <Combobox.Empty />
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
