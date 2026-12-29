import { FilterChip } from '../demo-app/filters'
import { RepoMark } from '../demo-app/marks'
import { Icon } from '../icons'
import { type BaseState, type Beat, defineScene } from '../scene/types'

/** Which chip the camera's focus is on. */
type State = BaseState & { chip?: number }

export const columnTypes = defineScene<State>({
  label: 'Five filters: text, number, date, one option and several options.',
  initial: {},
  beats: [0, 1, 2, 3, 4].map((chip): Beat<State> => [1400, { chip }]),
  restAt: 3,
  lens: {
    size: [360, 300],
    frame: [520, 350],
    perspective: 1200,
    blur: 0.8,
  },
  camera: ({ chip = 0 }) => ({
    target: [142, 150],
    at: [50, 50],
    rotate: [46, 0, -24],
    scale: 1.55,
    focus: [40 + chip * 5, 22 + chip * 14, 240, 88],
  }),
  view: () => (
    <div className="lone-chips absolute left-[10px] top-[30px] grid justify-items-start gap-[22px]">
      <FilterChip
        icon={<Icon name="text" />}
        name="Title"
        operator="contains"
        value="menu"
      />
      <FilterChip
        icon={<Icon name="chat" />}
        name="Messages"
        operator="is between"
        value="3 and 8"
      />
      <FilterChip
        icon={<Icon name="history" />}
        name="Last activity"
        operator="is after"
        value="Mar 14, 2027"
      />
      <FilterChip
        icon={<Icon name="repo" />}
        name="Repository"
        operator="is"
        value={
          <>
            <RepoMark repo="ship" />
            Ship
          </>
        }
      />
      <FilterChip
        icon={<Icon name="agent" />}
        name="Subagents"
        operator="includes any of"
        value="2 states"
      />
    </div>
  ),
})
