import { CommandMenu } from '../../../src/command-menu/index.js'
import { FAMILY_ROWS } from '../../fixtures/data.js'
import { defineTarget, rowLabels } from '../target.js'

// The typical menu of `bench/size/apps/command-menu.tsx`, with its size's rows.
function Menu({ rows }: { rows: readonly string[] }) {
  return (
    <CommandMenu.Root>
      <CommandMenu.Trigger>Commands</CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Popup className="command-popup">
          <CommandMenu.Surface>
            <CommandMenu.Input aria-label="Search" className="input" />
            <CommandMenu.List className="list scroll">
              {rows.map((label) => (
                <CommandMenu.Item key={label} value={label} className="row">
                  {label}
                </CommandMenu.Item>
              ))}
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

defineTarget({
  prepare: (size) => rowLabels(FAMILY_ROWS[size]),
  Closed: ({ data }) => <Menu rows={data} />,
  Interactive: ({ data }) => <Menu rows={data} />,
})
