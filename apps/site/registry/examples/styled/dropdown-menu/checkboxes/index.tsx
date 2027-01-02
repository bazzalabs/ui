'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const columns = ['Title', 'Status', 'Priority', 'Assignee', 'Due date']

export default function ColumnMenu() {
  const [visible, setVisible] = React.useState(['Title', 'Status'])

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Columns
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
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
