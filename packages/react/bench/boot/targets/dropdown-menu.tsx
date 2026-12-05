import { DropdownMenu } from '../../../src/dropdown-menu/index.js'
import { FAMILY_ROWS } from '../../fixtures/data.js'
import { defineTarget, rowLabels } from '../target.js'

// The typical menu of `bench/size/apps/dropdown-menu.tsx`, with its size's rows.
function Menu({ rows }: { rows: readonly string[] }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup className="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List className="list scroll">
                {rows.map((label) => (
                  <DropdownMenu.Item key={label} className="row">
                    {label}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

defineTarget({
  prepare: (size) => rowLabels(FAMILY_ROWS[size]),
  Closed: ({ data }) => <Menu rows={data} />,
  Interactive: ({ data }) => <Menu rows={data} />,
})
