'use client'

import * as React from 'react'
import { Combobox } from '@/registry/ui/combobox'

const people = [
  { value: 'amara', label: 'Amara Okafor' },
  { value: 'diego', label: 'Diego Santos' },
  { value: 'hana', label: 'Hana Suzuki' },
  { value: 'lena', label: 'Lena Fischer' },
  { value: 'omar', label: 'Omar Haddad' },
]

export default function ComboboxBasic() {
  const [assignee, setAssignee] = React.useState<string | null>(null)

  return (
    <Combobox.Root
      items={people}
      value={assignee}
      onValueChange={setAssignee}
      placeholder="Assign to..."
    >
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Assignee" />
        <Combobox.Clear />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface>
              <Combobox.List>
                <Combobox.Empty>No one by that name.</Combobox.Empty>
                {people.map(({ value, label }) => (
                  <Combobox.Item key={value} value={value} textValue={label}>
                    <Combobox.ItemLabel />
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
