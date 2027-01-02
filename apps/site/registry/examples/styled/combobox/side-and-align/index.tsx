'use client'

import { useState } from 'react'
import { Combobox } from '@/registry/ui/combobox'

const sides = ['top', 'right', 'bottom', 'left'] as const
type Side = (typeof sides)[number]

export default function SideCombobox() {
  const [side, setSide] = useState<Side>('bottom')

  return (
    <Combobox.Root
      value={side}
      onValueChange={(value) => setSide(value as Side)}
    >
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Side" />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        {/* focus-start */}
        <Combobox.Positioner side={side} align="center">
          {/* focus-end */}
          <Combobox.Popup>
            <Combobox.Surface>
              <Combobox.List>
                {sides.map((name) => (
                  <Combobox.Item key={name} value={name}>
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
