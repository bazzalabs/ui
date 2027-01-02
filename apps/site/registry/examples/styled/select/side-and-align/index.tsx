'use client'

import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

const sides = ['top', 'right', 'bottom', 'left'] as const
type Side = (typeof sides)[number]

export default function SideSelect() {
  const [side, setSide] = useState<Side>('bottom')

  return (
    <Select.Root value={side} onValueChange={(value) => setSide(value as Side)}>
      <Select.Trigger
        aria-label="Side"
        render={<Button variant="outline" className="w-40 justify-between" />}
      >
        <Select.Value />
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        {/* focus-start */}
        <Select.Positioner
          side={side}
          align="center"
          alignItemWithTrigger={false}
        >
          {/* focus-end */}
          <Select.Popup>
            <Select.Surface>
              <Select.List>
                {sides.map((name) => (
                  <Select.Item key={name} value={name}>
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
