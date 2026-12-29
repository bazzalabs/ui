'use client'

import * as React from 'react'
import { ContextMenu } from '@/registry/ui/context-menu'

const sides = ['top', 'right', 'bottom', 'left'] as const
const alignments = ['start', 'center', 'end'] as const

export default function PlacementMenu() {
  const [side, setSide] = React.useState<(typeof sides)[number]>('bottom')
  const [align, setAlign] = React.useState<(typeof alignments)[number]>('start')

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">In progress</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        {/* focus-start */}
        <ContextMenu.Positioner side={side} align={align}>
          {/* focus-end */}
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.RadioGroup
                  value={side}
                  onValueChange={(value) => setSide(value as typeof side)}
                >
                  <ContextMenu.GroupLabel>Side</ContextMenu.GroupLabel>
                  {sides.map((name) => (
                    <ContextMenu.RadioItem key={name} value={name}>
                      {name}
                      <ContextMenu.RadioItemIndicator />
                    </ContextMenu.RadioItem>
                  ))}
                </ContextMenu.RadioGroup>
                <ContextMenu.Separator />
                <ContextMenu.RadioGroup
                  value={align}
                  onValueChange={(value) => setAlign(value as typeof align)}
                >
                  <ContextMenu.GroupLabel>Align</ContextMenu.GroupLabel>
                  {alignments.map((name) => (
                    <ContextMenu.RadioItem key={name} value={name}>
                      {name}
                      <ContextMenu.RadioItemIndicator />
                    </ContextMenu.RadioItem>
                  ))}
                </ContextMenu.RadioGroup>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
