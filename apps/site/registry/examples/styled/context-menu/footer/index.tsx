'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ContextMenu } from '@/registry/ui/context-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature', 'Performance']

export default function LabelMenu() {
  const [checked, setChecked] = React.useState(['Bug'])

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">
          Labels ({checked.length})
        </span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            {/* focus-start */}
            <ContextMenu.Surface>
              <ContextMenu.Input placeholder="Find a label..." />
              <ContextMenu.List>
                <ContextMenu.CheckboxGroup
                  value={checked}
                  onValueChange={setChecked}
                >
                  {labels.map((label) => (
                    <ContextMenu.CheckboxItem key={label} value={label}>
                      <ContextMenu.CheckboxItemIndicator />
                      {label}
                    </ContextMenu.CheckboxItem>
                  ))}
                </ContextMenu.CheckboxGroup>
              </ContextMenu.List>
              <ContextMenu.Footer>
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
              </ContextMenu.Footer>
            </ContextMenu.Surface>
            {/* focus-end */}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
