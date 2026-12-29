import { Icon } from '../../icons'
import { Button, Input, List, Popup, Row } from '../../kit'
import { type BaseState, defineScene } from '../../scene/types'
import type { TakeApart } from '../types'
import { MENU } from './selectors'

type State = BaseState & { highlight?: number }

const fields = [
  { name: 'Model', icon: 'model' },
  { name: 'Repository', icon: 'repo' },
  { name: 'Subagents', icon: 'agent' },
  { name: 'Labels', icon: 'label' },
] as const

const scene = defineScene<State>({
  label:
    'A Filter menu with a search field and four rows. The highlight moves down from Model to Labels.',
  initial: {},
  beats: [
    [900, { highlight: 0 }],
    [330, { highlight: 1, keys: ['↓'] }],
    [330, { highlight: 2, keys: ['↓'] }],
    [1300, { highlight: 3, keys: ['↓'] }],
  ],
  lens: {
    size: [440, 360],
    frame: [720, 480],
    minScale: 0.62,
    lift: 24,
    blur: 0.7,
  },
  camera: () => ({
    target: [120, 135],
    at: [50, 50],
    rotate: [7, -17, 1],
    scale: 1.62,
    focus: [50, 50, 420, 400],
  }),
  view: ({ highlight }) => (
    <div className="relative w-fit">
      <Button target="button" size="sm" open>
        <Icon name="filter" />
        Filter
      </Button>
      <Popup instant style={{ top: 'calc(100% + 8px)', width: 220 }}>
        <Input placeholder="Filter by…" />
        <List>
          {fields.map(({ name, icon }, i) => (
            <Row
              key={name}
              icon={<Icon name={icon} />}
              highlighted={highlight === i}
            >
              {name}
            </Row>
          ))}
        </List>
      </Popup>
    </div>
  ),
})

/** The same menu with the browser's own looks. */
const UnstyledMenu = () => (
  <div className="unstyled size-full">
    <div className="border-b">
      <Input placeholder="Filter by…" className="!px-3.5 !text-[13px]" />
    </div>
    <div className="py-1">
      {[fields[0], fields[1], fields[3], fields[2]].map(({ name, icon }, i) => (
        <Row
          key={name}
          submenu
          icon={<Icon name={icon} />}
          highlighted={i === 3}
        >
          {name}
        </Row>
      ))}
    </div>
  </div>
)

const Classes = () => (
  <div className="px-4 py-3.5 font-mono text-[11.5px] leading-[21px] text-muted-foreground">
    rounded-lg border
    <br />
    bg-popover text-sm
    <br />
    h-8 px-4 gap-2
    <br />
    data-[highlighted]:
    <br />
    &nbsp;&nbsp;bg-accent
    <br />
    divide-y
  </div>
)

/** A finished menu, the styles it wears, and the unstyled one underneath. */
export const styles: TakeApart = {
  scene,
  plan: {
    rotate: [56, -36],
    cuts: [
      {
        id: 'button',
        find: '[data-target="button"]',
        height: -60,
        on: null,
        leaves: true,
      },
      {
        id: 'unstyled',
        place: ({ menu }) => menu!,
        height: 0,
        on: null,
        radius: 1,
        view: <UnstyledMenu />,
      },
      {
        id: 'classes',
        place: ({ menu }) => menu!,
        height: 118,
        on: 'unstyled',
        yours: true,
        view: <Classes />,
      },
      {
        id: 'menu',
        find: MENU,
        height: 236,
        on: 'classes',
        radius: 14,
        solid: true,
      },
    ],
    callouts: [
      {
        name: 'What people see',
        on: 'menu',
        side: 'right',
        yours: true,
        does: 'Looks like the rest of your app.',
      },
      {
        name: 'Your styles',
        on: 'classes',
        side: 'right',
        yours: true,
        does: 'Tailwind, or any CSS.',
      },
      {
        name: '@bazza-ui/react',
        on: 'unstyled',
        side: 'right',
        does: 'Behavior, focus and keyboard. No looks.',
      },
    ],
  },
}
