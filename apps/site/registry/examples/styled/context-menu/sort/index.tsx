'use client'

import * as React from 'react'
import { ContextMenu } from '@/registry/ui/context-menu'

const orders = ['Priority', 'Due date', 'Last updated', 'Title']

export default function SortMenu() {
  const [order, setOrder] = React.useState('Priority')

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">All issues</span>
        <span className="shrink-0 text-muted-foreground">Sort: {order}</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                {/* focus-start */}
                <ContextMenu.RadioGroup value={order} onValueChange={setOrder}>
                  {orders.map((name) => (
                    <ContextMenu.RadioItem key={name} value={name} closeOnClick>
                      {name}
                      <ContextMenu.RadioItemIndicator />
                    </ContextMenu.RadioItem>
                  ))}
                </ContextMenu.RadioGroup>
                {/* focus-end */}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
