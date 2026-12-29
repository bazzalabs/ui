'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature', 'Performance', 'Security']

export default function LabelCommands() {
  const [checked, setChecked] = React.useState(['Bug', 'Docs'])

  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Labels ({checked.length})
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Labels">
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              {/* focus-start */}
              <CommandMenu.CheckboxGroup
                value={checked}
                onValueChange={setChecked}
              >
                {labels.map((label) => (
                  <CommandMenu.CheckboxItem key={label} value={label}>
                    <CommandMenu.CheckboxItemIndicator />
                    {label}
                  </CommandMenu.CheckboxItem>
                ))}
              </CommandMenu.CheckboxGroup>
              {/* focus-end */}
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
