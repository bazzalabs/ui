import { FAMILY_ROWS } from '../../fixtures/data.js'
import { defineTarget, rowLabels } from '../target.js'
import { FloorMenu } from './floor.js'

// `dropdown-menu`'s floor: its typical menu's DOM, no library.
const Menu = ({ rows }: { rows: readonly string[] }) => (
  <FloorMenu rows={rows} opener="button" popup="menu" />
)

defineTarget({
  prepare: (size) => rowLabels(FAMILY_ROWS[size]),
  Closed: ({ data }) => <Menu rows={data} />,
  Interactive: ({ data }) => <Menu rows={data} />,
})
