'use client'

import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

const labels = ['Bug', 'Design', 'Docs', 'Feature']

export default function LabelSelect() {
  const [saved, setSaved] = useState(['Bug'])
  const [draft, setDraft] = useState(saved)

  return (
    // focus-start
    <Select.Root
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
      <Select.Trigger aria-label="Labels" render={<Button variant="outline" />}>
        Labels ({saved.length})
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false}>
          <Select.Popup>
            <Select.Surface>
              <Select.List>
                {labels.map((label) => (
                  <Select.Item key={label} value={label}>
                    <Select.ItemLabel />
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
