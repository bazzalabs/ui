'use client'

import { Combobox } from '@/registry/ui/combobox'

const roles = [
  { value: 'admin', label: 'Admin', can: 'Manages people and billing' },
  { value: 'member', label: 'Member', can: 'Creates and edits issues' },
  { value: 'guest', label: 'Guest', can: 'Reads issues and comments' },
]

export default function RoleCombobox() {
  return (
    <Combobox.Root items={roles} defaultValue="member">
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Role" />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup className="transition-[opacity,translate] data-starting-style:-translate-y-2 data-ending-style:-translate-y-2 motion-reduce:translate-none">
            <Combobox.Surface>
              <Combobox.List>
                {/* focus-start */}

                {roles.map(({ value, can }) => (
                  <Combobox.Item
                    key={value}
                    value={value}
                    className="h-auto py-2"
                  >
                    <span className="flex flex-col gap-0.5">
                      <Combobox.ItemLabel />
                      <small className="text-xs opacity-60">{can}</small>
                    </span>
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
                {/* focus-end */}
                <Combobox.Empty />
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
