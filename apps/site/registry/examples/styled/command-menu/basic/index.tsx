'use client'

import { Kbd } from '@bazza-ui/react/kbd'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CommandMenu } from '@/registry/ui/command-menu'

export default function AppCommands() {
  return (
    // focus-start
    <CommandMenu.Root hotkey="mod+k">
      {/* focus-end */}
      <CommandMenu.Trigger render={<Button variant="outline" />}>
        Search commands
        <Kbd.Root
          keys="mod+k"
          className="flex gap-1 text-xs text-muted-foreground"
        />
      </CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Backdrop />
        <CommandMenu.Popup aria-label="Commands">
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              <CommandMenu.Group>
                <CommandMenu.GroupLabel>Issues</CommandMenu.GroupLabel>
                <CommandMenu.Item
                  value="Create issue"
                  keywords={['new', 'add']}
                  onSelect={() => toast('Issue created')}
                >
                  Create issue
                </CommandMenu.Item>
                <CommandMenu.Item
                  value="Show my issues"
                  keywords={['assigned']}
                  onSelect={() => toast('Showing your issues')}
                >
                  Show my issues
                </CommandMenu.Item>
              </CommandMenu.Group>
              <CommandMenu.Group>
                <CommandMenu.GroupLabel>App</CommandMenu.GroupLabel>
                <CommandMenu.Item
                  value="Invite a teammate"
                  keywords={['people', 'member']}
                  onSelect={() => toast('Invite sent')}
                >
                  Invite a teammate
                </CommandMenu.Item>
                <CommandMenu.Item
                  value="Use dark mode"
                  keywords={['theme', 'night']}
                  onSelect={() => toast('Dark mode is on')}
                >
                  Use dark mode
                </CommandMenu.Item>
                <CommandMenu.Item
                  value="Sign out"
                  onSelect={() => toast('Signed out')}
                >
                  Sign out
                </CommandMenu.Item>
              </CommandMenu.Group>
              <CommandMenu.Empty />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
