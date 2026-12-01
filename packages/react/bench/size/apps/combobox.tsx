import { Combobox } from '@bazza-ui/react/combobox'
export const App = () => (
  <Combobox.Root items={[{ value: 'apple', label: 'Apple' }]}>
    <Combobox.Input aria-label="Fruit" />
    <Combobox.Portal>
      <Combobox.Positioner>
        <Combobox.Popup>
          <Combobox.Surface>
            <Combobox.List>
              <Combobox.Item value="apple">Apple</Combobox.Item>
            </Combobox.List>
          </Combobox.Surface>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
)
