'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

const columns = [
  'Title',
  'Status',
  'Priority',
  'Assignee',
  'Labels',
  'Due date',
  'Created',
  'Updated',
]

export default function ColumnCommands() {
  const [visible, setVisible] = React.useState(['Title', 'Status', 'Assignee'])
  const all = visible.length === columns.length

  return (
    <CommandMenu.Root dragSelection="rubber-band">
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Columns
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Columns">
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              {/* focus-start */}
              <CommandMenu.CheckboxItem
                value="All columns"
                checked={all}
                onCheckedChange={(checked) =>
                  setVisible(checked ? columns : [])
                }
              >
                <CommandMenu.CheckboxItemIndicator />
                All columns
              </CommandMenu.CheckboxItem>
              <CommandMenu.Separator />
              <CommandMenu.CheckboxGroup
                value={visible}
                onValueChange={setVisible}
              >
                {columns.map((column) => (
                  <CommandMenu.CheckboxItem key={column} value={column}>
                    <CommandMenu.CheckboxItemIndicator />
                    {column}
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
