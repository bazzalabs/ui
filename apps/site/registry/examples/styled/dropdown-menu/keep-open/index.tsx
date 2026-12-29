'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

export default function ZoomMenu() {
  const [zoom, setZoom] = useState(100)

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Zoom: {zoom}%
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                <DropdownMenu.Item
                  closeOnClick={false}
                  onSelect={() => setZoom(zoom + 10)}
                >
                  Zoom in
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  closeOnClick={false}
                  disabled={zoom === 10}
                  onSelect={() => setZoom(zoom - 10)}
                >
                  Zoom out
                </DropdownMenu.Item>
                <DropdownMenu.Item onSelect={() => setZoom(100)}>
                  Zoom to 100%
                </DropdownMenu.Item>
                {/* focus-end */}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
