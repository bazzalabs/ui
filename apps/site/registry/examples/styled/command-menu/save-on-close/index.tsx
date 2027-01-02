'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature']

export default function LabelCommands() {
  const [saved, setSaved] = React.useState(['Bug'])
  const [draft, setDraft] = React.useState(saved)

  return (
    // focus-start
    <CommandMenu.Root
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
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Labels ({saved.length})
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Labels">
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              <CommandMenu.CheckboxGroup value={draft} onValueChange={setDraft}>
                {labels.map((label) => (
                  <CommandMenu.CheckboxItem key={label} value={label}>
                    <CommandMenu.CheckboxItemIndicator />
                    {label}
                  </CommandMenu.CheckboxItem>
                ))}
              </CommandMenu.CheckboxGroup>
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
