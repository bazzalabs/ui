'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const sides = ['top', 'right', 'bottom', 'left'] as const
const alignments = ['start', 'center', 'end'] as const

export default function PlacementMenu() {
  const [side, setSide] = React.useState<(typeof sides)[number]>('bottom')
  const [align, setAlign] = React.useState<(typeof alignments)[number]>('start')

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Place the menu
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        {/* focus-start */}
        <DropdownMenu.Positioner side={side} align={align}>
          {/* focus-end */}
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.RadioGroup
                  value={side}
                  onValueChange={(value) => setSide(value as typeof side)}
                >
                  <DropdownMenu.GroupLabel>Side</DropdownMenu.GroupLabel>
                  {sides.map((name) => (
                    <DropdownMenu.RadioItem key={name} value={name}>
                      {name}
                      <DropdownMenu.RadioItemIndicator />
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator />
                <DropdownMenu.RadioGroup
                  value={align}
                  onValueChange={(value) => setAlign(value as typeof align)}
                >
                  <DropdownMenu.GroupLabel>Align</DropdownMenu.GroupLabel>
                  {alignments.map((name) => (
                    <DropdownMenu.RadioItem key={name} value={name}>
                      {name}
                      <DropdownMenu.RadioItemIndicator />
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
