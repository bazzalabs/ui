'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature']

export default function LabelMenu() {
  const [saved, setSaved] = React.useState(['Bug'])
  const [draft, setDraft] = React.useState(saved)

  return (
    // focus-start
    <ContextMenu.Root
      onOpenChange={(open, { reason }) => {
        if (open) return
        if (reason === 'escape-key') {
          setDraft(saved)
          toast('Nothing changed')
        } else {
          setSaved(draft)
          toast(`Saved ${draft.join(', ') || 'no labels'}`)
        }
      }}
    >
      {/* focus-end */}
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">
          Labels ({saved.length})
        </span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.CheckboxGroup
                  value={draft}
                  onValueChange={setDraft}
                >
                  {labels.map((label) => (
                    <ContextMenu.CheckboxItem key={label} value={label}>
                      <ContextMenu.CheckboxItemIndicator />
                      {label}
                    </ContextMenu.CheckboxItem>
                  ))}
                </ContextMenu.CheckboxGroup>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
