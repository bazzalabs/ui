'use client'

import * as React from 'react'
import { ContextMenu } from '@/registry/ui/context-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature', 'Performance', 'Security']

export default function LabelMenu() {
  const [checked, setChecked] = React.useState(['Bug', 'Docs'])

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
            <ContextMenu.Surface>
              <ContextMenu.List>
                {/* focus-start */}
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
                {/* focus-end */}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
