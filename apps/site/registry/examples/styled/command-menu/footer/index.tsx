'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature', 'Performance']

export default function LabelCommands() {
  const [checked, setChecked] = React.useState(['Bug'])

  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Labels
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Labels">
          {/* focus-start */}
          <CommandMenu.Surface>
            <CommandMenu.Input placeholder="Find a label..." />
            <CommandMenu.List>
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
              <CommandMenu.Empty />
            </CommandMenu.List>
            <CommandMenu.Footer>
              <Button variant="ghost" size="sm" onClick={() => setChecked([])}>
                Clear
              </Button>
              <Button size="sm" onClick={() => toast('Label settings')}>
                Edit labels
              </Button>
            </CommandMenu.Footer>
          </CommandMenu.Surface>
          {/* focus-end */}
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
