'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const labels = ['Bug', 'Design', 'Docs', 'Feature']

export default function LabelMenu() {
  const [saved, setSaved] = React.useState(['Bug'])
  const [draft, setDraft] = React.useState(saved)

  return (
    // focus-start
    <DropdownMenu.Root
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
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Labels ({saved.length})
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.CheckboxGroup
                  value={draft}
                  onValueChange={setDraft}
                >
                  {labels.map((label) => (
                    <DropdownMenu.CheckboxItem key={label} value={label}>
                      <DropdownMenu.CheckboxItemIndicator />
                      {label}
                    </DropdownMenu.CheckboxItem>
                  ))}
                </DropdownMenu.CheckboxGroup>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
