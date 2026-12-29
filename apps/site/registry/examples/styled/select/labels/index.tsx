'use client'

import { ChevronDownIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Select } from '@/registry/ui/select'

const labels = [
  { value: 'bug', label: 'Bug', color: 'bg-red-500' },
  { value: 'design', label: 'Design', color: 'bg-purple-500' },
  { value: 'docs', label: 'Docs', color: 'bg-blue-500' },
  { value: 'feature', label: 'Feature', color: 'bg-green-500' },
  { value: 'performance', label: 'Performance', color: 'bg-amber-500' },
]

export default function LabelSelect() {
  return (
    <Select.Root
      items={labels}
      multiple
      defaultValues={['bug', 'docs', 'performance']}
    >
      <Select.Trigger aria-label="Labels" render={<Button variant="outline" />}>
        {/* focus-start */}
        <Select.Value<string>>
          {({ values }) => (
            <span className="flex items-center gap-2">
              {labels
                .filter(({ value }) => values.includes(value))
                .map(({ value, color }) => (
                  <Dot key={value} color={color} />
                ))}
              {values.length === 1 ? '1 label' : `${values.length} labels`}
            </span>
          )}
        </Select.Value>
        {/* focus-end */}
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false}>
          <Select.Popup>
            <Select.Surface>
              <Select.List>
                {labels.map(({ value, color }) => (
                  <Select.Item key={value} value={value}>
                    <span className="flex items-center gap-2">
                      <Dot color={color} />
                      <Select.ItemLabel />
                    </span>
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

function Dot({ color }: { color?: string }) {
  return <span className={cn('size-2.5 rounded-full', color)} />
}
