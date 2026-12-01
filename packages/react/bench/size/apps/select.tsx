import { Select } from '@bazza-ui/react/select'
export const App = () => (
  <Select.Root>
    <Select.Trigger>
      <Select.Value placeholder="Fruit" />
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner>
        <Select.Popup>
          <Select.Surface>
            <Select.List>
              <Select.Item value="apple">
                <Select.ItemLabel>Apple</Select.ItemLabel>
              </Select.Item>
            </Select.List>
          </Select.Surface>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
)
