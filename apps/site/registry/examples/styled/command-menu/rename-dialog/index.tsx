'use client'

import { Dialog } from '@base-ui/react/dialog'
import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

export default function IssueCommands() {
  const [renaming, setRenaming] = React.useState(false)
  const trigger = React.useRef<HTMLButtonElement>(null)

  return (
    <>
      {/* focus-start */}
      <CommandMenu.Root>
        <CommandMenu.Trigger
          ref={trigger}
          render={<Button variant="outline" />}
        >
          Issue actions
        </CommandMenu.Trigger>
        <CommandMenu.Portal>
          <CommandMenu.Backdrop />
          <CommandMenu.Popup aria-label="Issue actions">
            <CommandMenu.Surface>
              <CommandMenu.Input />
              <CommandMenu.List>
                <CommandMenu.Item onSelect={() => setRenaming(true)}>
                  Rename…
                </CommandMenu.Item>
                <CommandMenu.Item onSelect={() => toast('Copied the link')}>
                  Copy link
                </CommandMenu.Item>
                <CommandMenu.Empty />
              </CommandMenu.List>
            </CommandMenu.Surface>
          </CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>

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
