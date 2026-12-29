'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

export default function ZoomCommands() {
  const [zoom, setZoom] = useState(100)

  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Zoom: {zoom}%
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Zoom">
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              {/* focus-start */}
              <CommandMenu.Item
                closeOnClick={false}
                onSelect={() => setZoom(zoom + 10)}
              >
                Zoom in
              </CommandMenu.Item>
              <CommandMenu.Item
                closeOnClick={false}
                disabled={zoom === 10}
                onSelect={() => setZoom(zoom - 10)}
              >
                Zoom out
              </CommandMenu.Item>
              <CommandMenu.Item onSelect={() => setZoom(100)}>
                Zoom to 100%
              </CommandMenu.Item>
              {/* focus-end */}
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
