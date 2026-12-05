import { Select } from '../../../src/select/index.js'
import { FAMILY_ROWS } from '../../fixtures/data.js'
import { defineTarget, rowLabels } from '../target.js'

// The typical menu of `bench/size/apps/select.tsx`, with its size's rows.
function Menu({ rows }: { rows: readonly string[] }) {
  return (
    <Select.Root>
      <Select.Trigger>
        <Select.Value placeholder="Fruit" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup className="popup">
            <Select.Surface>
              <Select.List className="list scroll">
                {rows.map((label) => (
                  <Select.Item key={label} value={label} className="row">
                    <Select.ItemLabel>{label}</Select.ItemLabel>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

defineTarget({
  prepare: (size) => rowLabels(FAMILY_ROWS[size]),
  Closed: ({ data }) => <Menu rows={data} />,
  Interactive: ({ data }) => <Menu rows={data} />,
})
