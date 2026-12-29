'use client'

import { toast } from 'sonner'
import { CommandMenu } from '@/registry/ui/command-menu'

const views = [
  { name: 'My issues', keywords: ['assigned', 'mine'] },
  { name: 'Active', keywords: ['open', 'started'] },
  { name: 'Backlog', keywords: ['later'] },
  { name: 'Archived', keywords: ['closed', 'old'] },
]

export default function ViewList() {
  return (
    <div className="w-full max-w-md rounded-md border">
      {/* focus-start */}
      <CommandMenu.Root inline>
        <CommandMenu.Surface>
          <CommandMenu.Input placeholder="Find a view..." />
          <CommandMenu.List>
            {/* focus-end */}
            {views.map(({ name, keywords }) => (
              <CommandMenu.Item
                key={name}
                value={name}
                keywords={keywords}
                onSelect={() => toast(`Opened “${name}”`)}
              >
                {name}
              </CommandMenu.Item>
            ))}
            <CommandMenu.Empty />
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Root>
    </div>
  )
}
