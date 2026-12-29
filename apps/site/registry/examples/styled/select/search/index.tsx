'use client'

import { ChevronDownIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

const labels = [
  { value: 'bug', label: 'Bug', keywords: ['broken', 'error'] },
  { value: 'design', label: 'Design', keywords: ['look', 'colour'] },
  { value: 'docs', label: 'Docs', keywords: ['guide', 'text'] },
  { value: 'feature', label: 'Feature', keywords: ['new', 'idea'] },
  { value: 'performance', label: 'Performance', keywords: ['slow', 'fast'] },
  { value: 'security', label: 'Security', keywords: ['leak', 'password'] },
]

export default function LabelSelect() {
  return (
    <Select.Root items={labels} defaultValue="bug">
      <Select.Trigger
        aria-label="Label"
        render={<Button variant="outline" className="w-40 justify-between" />}
      >
        <Select.Value />
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false}>
          <Select.Popup>
            {/* focus-start */}
            <Select.Surface>
              <Select.Input placeholder="Search labels…" />
              <Select.List>
                {labels.map(({ value, keywords }) => (
                  <Select.Item key={value} value={value} keywords={keywords}>
                    <Select.ItemLabel />
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Surface>
            {/* focus-end */}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
