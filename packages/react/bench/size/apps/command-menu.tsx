import { CommandMenu } from '@bazza-ui/react/command-menu'
export const App = () => (
  <CommandMenu.Root>
    <CommandMenu.Trigger>Commands</CommandMenu.Trigger>
    <CommandMenu.Portal>
      <CommandMenu.Popup>
        <CommandMenu.Surface>
          <CommandMenu.Input aria-label="Search" />
          <CommandMenu.List>
            <CommandMenu.Item value="one">One</CommandMenu.Item>
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Popup>
    </CommandMenu.Portal>
  </CommandMenu.Root>
)
