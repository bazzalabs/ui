'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Combobox } from '@/registry/ui/combobox'

const labels = ['Bug', 'Design', 'Docs', 'Feature']

export default function LabelCombobox() {
  const [saved, setSaved] = useState(['Bug'])
  const [draft, setDraft] = useState(saved)

  return (
    // focus-start
    <Combobox.Root
      multiple
      values={draft}
      onValuesChange={setDraft}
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
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Labels" placeholder="Add labels..." />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface>
              <Combobox.List>
                {labels.map((label) => (
                  <Combobox.Item key={label} value={label}>
                    <Combobox.ItemLabel />
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
                <Combobox.Empty />
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
