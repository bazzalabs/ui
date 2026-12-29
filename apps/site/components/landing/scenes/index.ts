import { asyncNodes } from './async-nodes'
import { columnTypes } from './column-types'
import { deepSearch } from './deep-search'
import { dragSelection } from './drag-selection'
import { filtersAsData } from './filters-as-data'
import { focusManagement } from './focus-management'
import { focusZones } from './focus-zones'
import { fuzzySearch } from './fuzzy-search'
import { hiddenInput } from './hidden-input'
import { locales } from './locales'
import { operators } from './operators'
import { shortcuts } from './shortcuts'
import { subpages } from './subpages'
import { treeItems } from './tree-items'

/** Every picture that plays by itself, by name, so a server component can ask for one. */
export const scenes = {
  asyncNodes,
  columnTypes,
  deepSearch,
  dragSelection,
  filtersAsData,
  focusManagement,
  focusZones,
  fuzzySearch,
  hiddenInput,
  locales,
  operators,
  shortcuts,
  subpages,
  treeItems,
}
export type SceneId = keyof typeof scenes
