'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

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

export default function ColumnMenu() {
  const [visible, setVisible] = React.useState(['Title', 'Status', 'Assignee'])
  const all = visible.length === columns.length

  return (
    <DropdownMenu.Root dragSelection="rubber-band">
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Columns
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                <DropdownMenu.CheckboxItem
                  value="All columns"
                  checked={all}
                  onCheckedChange={(checked) =>
                    setVisible(checked ? columns : [])
                  }
                >
                  <DropdownMenu.CheckboxItemIndicator />
                  All columns
                </DropdownMenu.CheckboxItem>
                <DropdownMenu.Separator />
                <DropdownMenu.CheckboxGroup
                  value={visible}
                  onValueChange={setVisible}
                >
                  {columns.map((column) => (
                    <DropdownMenu.CheckboxItem key={column} value={column}>
                      <DropdownMenu.CheckboxItemIndicator />
                      {column}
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
