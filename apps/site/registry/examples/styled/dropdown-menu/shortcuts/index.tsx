'use client'

import { CopyIcon, ExternalLinkIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

export default function IssueMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Issue actions
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                <DropdownMenu.Item
                  value="Duplicate"
                  shortcut="d"
                  onSelect={() => toast('Issue duplicated')}
                >
                  <CopyIcon className="size-4 text-muted-foreground" />
                  Duplicate
                  <DropdownMenu.Shortcut />
                </DropdownMenu.Item>
                <DropdownMenu.LinkItem
                  value="View on GitHub"
                  href="https://github.com/bazzalabs/ui/issues"
                >
                  <ExternalLinkIcon className="size-4 text-muted-foreground" />
                  View on GitHub
                </DropdownMenu.LinkItem>
                {/* focus-end */}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
