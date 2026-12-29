'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'

export default function TeamMenu() {
  const [team, setTeam] = React.useState('Web')

  const row = (name: string) => (
    <DropdownMenu.TreeItem
      onSelect={() => setTeam(name)}
      className="pl-[calc(var(--tree-depth)*1rem+1rem)]"
    >
      {name}
    </DropdownMenu.TreeItem>
  )

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger render={<Button variant="outline" />}>
        Team: {team}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                {/* focus-start */}
                {row('Product')}
                <DropdownMenu.Tree>
                  {row('Web')}
                  <DropdownMenu.Tree>{row('Docs')}</DropdownMenu.Tree>
                  {row('Mobile')}
                </DropdownMenu.Tree>
                {row('Support')}
                {/* focus-end */}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
