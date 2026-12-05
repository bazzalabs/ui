import { Combobox } from '../../../src/combobox/index.js'
import { FAMILY_ROWS } from '../../fixtures/data.js'
import { defineTarget, rowLabels } from '../target.js'

// The typical menu of `bench/size/apps/combobox.tsx`, with its size's rows.
function Menu({ items }: { items: { value: string; label: string }[] }) {
  return (
    <Combobox.Root items={items}>
      <Combobox.Input aria-label="Fruit" className="input" />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup className="popup">
            <Combobox.Surface>
              <Combobox.List className="list scroll">
                {items.map((item) => (
                  <Combobox.Item
                    key={item.value}
                    value={item.value}
                    className="row"
                  >
                    {item.label}
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

defineTarget({
  prepare: (size) =>
    rowLabels(FAMILY_ROWS[size]).map((label) => ({ value: label, label })),
  Closed: ({ data }) => <Menu items={data} />,
  Interactive: ({ data }) => <Menu items={data} />,
})
