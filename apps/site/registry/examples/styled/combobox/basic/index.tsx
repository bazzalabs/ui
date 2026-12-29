'use client'

import { Combobox } from '@/registry/ui/combobox'

const people = [
  { value: 'amara', label: 'Amara Okafor' },
  { value: 'diego', label: 'Diego Santos' },
  { value: 'hana', label: 'Hana Suzuki' },
  { value: 'lena', label: 'Lena Fischer' },
  { value: 'omar', label: 'Omar Haddad' },
]

export default function AssigneeCombobox() {
  return (
    <Combobox.Root items={people} placeholder="Assign to...">
      {/* focus-start */}
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Assignee" />
        <Combobox.Clear />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      {/* focus-end */}
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface>
              <Combobox.List>
                {people.map(({ value }) => (
                  <Combobox.Item key={value} value={value}>
                    <Combobox.ItemLabel />
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
                <Combobox.Empty>No one by that name.</Combobox.Empty>
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
