'use client'

import type { ItemDef } from '@bazza-ui/react/dropdown-menu'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

const titles = ['Fix the login page', 'Speed up search', 'Rewrite the intro']

// focus-start
const issues = Array.from(
  { length: 5000 },
  (_, index): ItemDef => ({
    kind: 'item',
    value: `#${index + 1} ${titles[index % titles.length]}`,
    onSelect: () => toast(`Linked #${index + 1}`),
    render: ({ props }) => (
      <DropdownMenu.Item {...props}>{props.value}</DropdownMenu.Item>
    ),
  }),
)

export default function LinkIssueMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Link an issue
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface content={issues}>
              <DropdownMenu.Input placeholder="Find an issue..." />
              <DropdownMenu.List virtualized />
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
// focus-end
