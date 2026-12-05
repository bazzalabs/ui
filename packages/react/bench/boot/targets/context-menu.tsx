import { ContextMenu } from '../../../src/context-menu/index.js'
import { FAMILY_ROWS } from '../../fixtures/data.js'
import { defineTarget, rowLabels } from '../target.js'

// The typical menu of `bench/size/apps/context-menu.tsx`, with its size's rows.
function Menu({ rows }: { rows: readonly string[] }) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="area">Area</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup className="popup">
            <ContextMenu.Surface>
              <ContextMenu.List className="list scroll">
                {rows.map((label) => (
                  <ContextMenu.Item key={label} className="row">
                    {label}
                  </ContextMenu.Item>
                ))}
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

defineTarget({
  prepare: (size) => rowLabels(FAMILY_ROWS[size]),
  Closed: ({ data }) => <Menu rows={data} />,
  Interactive: ({ data }) => <Menu rows={data} />,
})
