'use client'

import {
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  CircleXIcon,
} from 'lucide-react'
import { Combobox } from '@/registry/ui/combobox'

const open = [
  { value: 'todo', label: 'Todo', Icon: CircleIcon },
  { value: 'in-progress', label: 'In progress', Icon: CircleDotIcon },
]
const closed = [
  { value: 'done', label: 'Done', Icon: CircleCheckIcon },
  { value: 'cancelled', label: 'Cancelled', Icon: CircleXIcon },
]

export default function StatusCombobox() {
  return (
    <Combobox.Root items={[...open, ...closed]} defaultValue="in-progress">
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Status" />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface>
              <Combobox.List>
                {/* focus-start */}

                {open.map(({ value, Icon }) => (
                  <Combobox.Item key={value} value={value}>
                    <span className="flex items-center gap-2">
                      <Icon className="size-4 text-muted-foreground" />
                      <Combobox.ItemLabel />
                    </span>
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
                <Combobox.Separator />
                <Combobox.Group>
                  <Combobox.GroupLabel>Closed</Combobox.GroupLabel>
                  {closed.map(({ value, Icon }) => (
                    <Combobox.Item
                      key={value}
                      value={value}
                      disabled={value === 'cancelled'}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="size-4 text-muted-foreground" />
                        <Combobox.ItemLabel />
                      </span>
                      <Combobox.ItemIndicator />
                    </Combobox.Item>
                  ))}
                </Combobox.Group>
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
