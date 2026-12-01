import { DropdownMenu } from '@bazza-ui/react/dropdown-menu'
export const App = () => (
  <DropdownMenu.Root>
    <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Positioner>
        <DropdownMenu.Popup>
          <DropdownMenu.Surface>
            <DropdownMenu.List>
              <DropdownMenu.Item>One</DropdownMenu.Item>
            </DropdownMenu.List>
          </DropdownMenu.Surface>
        </DropdownMenu.Popup>
      </DropdownMenu.Positioner>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
)
