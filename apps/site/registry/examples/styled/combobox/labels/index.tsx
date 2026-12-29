'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/registry/ui/combobox'

const labels = ['Bug', 'Design', 'Docs', 'Feature', 'Performance', 'Security']

export default function LabelCombobox() {
  const [picked, setPicked] = React.useState(['Bug', 'Docs'])

  return (
    <div className="flex w-64 flex-col gap-2">
      {/* focus-start */}
      <Combobox.Root multiple values={picked} onValuesChange={setPicked}>
        {/* focus-end */}
        <Combobox.InputWrapper>
          <Combobox.Input aria-label="Labels" placeholder="Add labels..." />
          <Combobox.Clear />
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
      <div className="flex min-h-8 flex-wrap gap-2">
        {picked.map((label) => (
          <Button
            key={label}
            variant="outline"
            size="sm"
            aria-label={`Remove ${label}`}
            onClick={() => setPicked(picked.filter((other) => other !== label))}
          >
            {label} ×
          </Button>
        ))}
      </div>
    </div>
  )
}
