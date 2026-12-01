import { ContextMenu } from '@bazza-ui/react/context-menu'
export const App = () => (
  <ContextMenu.Root>
    <ContextMenu.Trigger>Area</ContextMenu.Trigger>
    <ContextMenu.Portal>
      <ContextMenu.Positioner>
        <ContextMenu.Popup>
          <ContextMenu.Surface>
            <ContextMenu.List>
              <ContextMenu.Item>One</ContextMenu.Item>
            </ContextMenu.List>
          </ContextMenu.Surface>
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  </ContextMenu.Root>
)
