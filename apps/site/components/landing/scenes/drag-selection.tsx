import { GroupLabel, List, Popup, Row } from '../kit'
import { type BaseState, defineScene } from '../scene/types'

type State = BaseState & {
  /** How many rows the drag has crossed. */
  crossed?: number
  done?: boolean
}

const settings = [
  'Title',
  'Repository',
  'Model',
  'Branch',
  'Last activity',
  'Pull request',
]

export const dragSelection = defineScene<State>({
  label: 'A press and drag over four settings selects all four.',
  initial: {},
  beats: [
    [700, { pointer: 'setting-1@0.09' }],
    [260, { press: true, crossed: 1 }],
    [260, { press: true, pointer: 'setting-2@0.09', crossed: 2 }],
    [260, { press: true, pointer: 'setting-3@0.09', crossed: 3 }],
    [560, { press: true, pointer: 'setting-4@0.09', crossed: 4 }],
    [1700, { done: true }],
    [500, { pointer: null }],
  ],
  restAt: 4,
  lens: {
    size: [260, 270],
    frame: [520, 350],
    perspective: 1100,
    lift: 10,
  },
  camera: ({ crossed = 1 }) => ({
    target: [130, 60 + crossed * 26],
    at: [48, 52],
    rotate: [44, 0, -26],
    scale: 1.4,
    focus: [46, 52, 210, 130],
  }),
  view: ({ crossed = 0, done }) => (
    <Popup instant className="left-[30px] top-[20px] w-[200px]">
      <List>
        <GroupLabel first>Show on each chat</GroupLabel>
        {settings.map((name, i) => {
          const dragged = i > 0 && i <= crossed
          return (
            <Row
              key={name}
              target={`setting-${i}`}
              pending={dragged && !done}
              highlighted={done && i === 4}
              checked={i === 0 || dragged}
            >
              {name}
            </Row>
          )
        })}
      </List>
    </Popup>
  ),
})
