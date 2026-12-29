'use client'

import { Dialog } from '@base-ui/react/dialog'
import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ContextMenu } from '@/registry/ui/context-menu'

export default function IssueMenu() {
  const [renaming, setRenaming] = React.useState(false)
  const trigger = React.useRef<HTMLDivElement>(null)

  return (
    <>
      {/* focus-start */}
      <ContextMenu.Root>
        <ContextMenu.Trigger
          ref={trigger}
          tabIndex={-1}
          className="flex w-full max-w-md items-center justify-between gap-6 rounded-md border px-3 py-2.5 text-sm data-popup-open:bg-accent"
        >
          <span className="truncate">Search skips archived issues</span>
          <span className="shrink-0 text-muted-foreground">In progress</span>
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Surface>
                <ContextMenu.List>
                  <ContextMenu.Item onSelect={() => setRenaming(true)}>
                    Rename…
                  </ContextMenu.Item>
                  <ContextMenu.Item onSelect={() => toast('Copied the link')}>
                    Copy link
                  </ContextMenu.Item>
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>

      <Dialog.Root open={renaming} onOpenChange={setRenaming}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Popup
            finalFocus={trigger}
            className="fixed top-1/2 left-1/2 z-50 flex w-80 -translate-1/2 flex-col gap-4 rounded-lg border bg-background p-6"
          >
            <Dialog.Title className="font-medium">Rename issue</Dialog.Title>
            <input
              aria-label="Title"
              defaultValue="Search skips archived issues"
              className="rounded-md border px-3 py-1.5 text-sm"
            />
            <Button onClick={() => setRenaming(false)}>Save</Button>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      {/* focus-end */}
    </>
  )
}
