'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const orders = ['Priority', 'Due date', 'Last updated', 'Title']

export default function SortMenu() {
  const [order, setOrder] = React.useState('Priority')

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Sort: {order}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                <DropdownMenu.RadioGroup value={order} onValueChange={setOrder}>
                  {orders.map((name) => (
                    <DropdownMenu.RadioItem
                      key={name}
                      value={name}
                      closeOnClick
                    >
                      {name}
                      <DropdownMenu.RadioItemIndicator />
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
                {/* focus-end */}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
