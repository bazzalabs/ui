'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature', 'Performance', 'Security']

export default function LabelMenu() {
  const [checked, setChecked] = React.useState(['Bug', 'Docs'])

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Labels ({checked.length})
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                <DropdownMenu.CheckboxGroup
                  value={checked}
                  onValueChange={setChecked}
                >
                  {labels.map((label) => (
                    <DropdownMenu.CheckboxItem key={label} value={label}>
                      <DropdownMenu.CheckboxItemIndicator />
                      {label}
                    </DropdownMenu.CheckboxItem>
                  ))}
                </DropdownMenu.CheckboxGroup>
                {/* focus-end */}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
