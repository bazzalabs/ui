'use client'

import { useState } from 'react'
import { ContextMenu } from '@/registry/ui/context-menu'

export default function ZoomMenu() {
  const [zoom, setZoom] = useState(100)

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Map of the office</span>
        <span className="shrink-0 text-muted-foreground">Zoom: {zoom}%</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                {/* focus-start */}
                <ContextMenu.Item
                  closeOnClick={false}
                  onSelect={() => setZoom(zoom + 10)}
                >
                  Zoom in
                </ContextMenu.Item>
                <ContextMenu.Item
                  closeOnClick={false}
                  disabled={zoom === 10}
                  onSelect={() => setZoom(zoom - 10)}
                >
                  Zoom out
                </ContextMenu.Item>
                <ContextMenu.Item onSelect={() => setZoom(100)}>
                  Zoom to 100%
                </ContextMenu.Item>
                {/* focus-end */}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
