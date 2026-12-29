'use client'

import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { ContextMenu } from '@/registry/ui/context-menu'
import { labels } from './data'

export default function AddLabel() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent">
        <span className="truncate">Search skips archived issues</span>
        <span className="shrink-0 text-muted-foreground">No labels</span>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            {/* focus-start */}
            <ContextMenu.Surface>
              <ContextMenu.Input placeholder="Search labels…" />
              <ContextMenu.List>
                {labels.map((label) => (
                  <ContextMenu.Item
                    key={label.name}
                    value={label.name}
                    keywords={label.keywords}
                    onSelect={() => toast(`Added ${label.name}`)}
                  >
                    <span
                      className={cn('size-2.5 rounded-full', label.color)}
                    />
                    {label.name}
                  </ContextMenu.Item>
                ))}
              </ContextMenu.List>
            </ContextMenu.Surface>
            {/* focus-end */}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
