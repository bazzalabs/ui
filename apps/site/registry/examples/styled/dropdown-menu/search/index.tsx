'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'
import { labels } from './data'

export default function AddLabel() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Add label
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            {/* focus-start */}
            <DropdownMenu.Surface>
              <DropdownMenu.Input placeholder="Search labels…" />
              <DropdownMenu.List>
                {labels.map((label) => (
                  <DropdownMenu.Item
                    key={label.name}
                    value={label.name}
                    keywords={label.keywords}
                    onSelect={() => toast(`Added ${label.name}`)}
                  >
                    <span
                      className={cn('size-2.5 rounded-full', label.color)}
                    />
                    {label.name}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
            {/* focus-end */}
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
