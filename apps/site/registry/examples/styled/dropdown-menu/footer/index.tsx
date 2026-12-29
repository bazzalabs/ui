'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature', 'Performance']

export default function LabelMenu() {
  const [checked, setChecked] = React.useState(['Bug'])

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Labels
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            {/* focus-start */}
            <DropdownMenu.Surface>
              <DropdownMenu.Input placeholder="Find a label..." />
              <DropdownMenu.List>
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
              </DropdownMenu.List>
              <DropdownMenu.Footer>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setChecked([])}
                >
                  Clear
                </Button>
                <Button size="sm" onClick={() => toast('Label settings')}>
                  Edit labels
                </Button>
              </DropdownMenu.Footer>
            </DropdownMenu.Surface>
            {/* focus-end */}
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
