'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const fileMenu = DropdownMenu.createHandle<string>()

const files = [
  { name: 'report.pdf', id: 'report-trigger' },
  { name: 'budget.xlsx', id: 'budget-trigger' },
  { name: 'notes.md', id: 'notes-trigger' },
]

export default function DropdownMenuDetachedTriggers() {
  return (
    <div className="flex flex-col gap-2">
      {files.map((file) => (
        <div key={file.id} className="flex items-center justify-between gap-6">
          <span className="text-sm">{file.name}</span>
          <DropdownMenu.Trigger
            id={file.id}
            handle={fileMenu}
            payload={file.name}
            render={<Button variant="outline" size="sm" />}
          >
            Actions
          </DropdownMenu.Trigger>
        </div>
      ))}
      {/* Not modal, so a click on another trigger moves the menu there */}
      <DropdownMenu.Root handle={fileMenu} modal={false}>
        {({ payload: file }) => (
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.Item
                      onSelect={() => toast(`Downloaded ${file}`)}
                    >
                      Download
                    </DropdownMenu.Item>
                    <DropdownMenu.Item onSelect={() => toast(`Shared ${file}`)}>
                      Share
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() => toast(`Deleted ${file}`)}
                    >
                      Delete
                    </DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        )}
      </DropdownMenu.Root>
    </div>
  )
}
