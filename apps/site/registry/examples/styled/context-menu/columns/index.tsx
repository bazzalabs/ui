'use client'

import * as React from 'react'
import { ContextMenu } from '@/registry/ui/context-menu'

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
    <ContextMenu.Root dragSelection="rubber-band">
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">All issues</span>
        <span className="shrink-0 text-muted-foreground">
          {visible.length} columns
        </span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                {/* focus-start */}
                <ContextMenu.CheckboxItem
                  value="All columns"
                  checked={all}
                  onCheckedChange={(checked) =>
                    setVisible(checked ? columns : [])
                  }
                >
                  <ContextMenu.CheckboxItemIndicator />
                  All columns
                </ContextMenu.CheckboxItem>
                <ContextMenu.Separator />
                <ContextMenu.CheckboxGroup
                  value={visible}
                  onValueChange={setVisible}
                >
                  {columns.map((column) => (
                    <ContextMenu.CheckboxItem key={column} value={column}>
                      <ContextMenu.CheckboxItemIndicator />
                      {column}
                    </ContextMenu.CheckboxItem>
                  ))}
                </ContextMenu.CheckboxGroup>
                {/* focus-end */}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
