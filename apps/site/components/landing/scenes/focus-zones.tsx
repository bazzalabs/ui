import { cn } from '@/lib/utils'
import { Icon } from '../icons'
import { Button, Group, Input, List, Popup, Row } from '../kit'
import { type BaseState, defineScene } from '../scene/types'
import { StatusIcon, statuses } from './people'

type State = BaseState & {
  ticked?: number[]
  highlight?: number
  /** The footer button that has focus. */
  focus?: 'clear' | 'apply'
}

const FooterButton = ({
  children,
  primary,
  focused,
}: {
  children: string
  primary?: boolean
  focused: boolean
}) => (
  <span
    className={cn(
      'grid h-[30px] flex-1 place-items-center rounded-[8px] text-[13px] font-medium transition-shadow duration-150',
      primary ? 'bg-primary text-primary-foreground' : 'border bg-background',
    )}
    style={{
      boxShadow: focused
        ? '0 0 0 2px var(--popover), 0 0 0 4px var(--pen)'
        : undefined,
    }}
  >
    {children}
  </span>
)

/* Buttons inside a menu. */
export const focusZones = defineScene<State>({
  label:
    'Two statuses are ticked. Tab moves from the search field to Clear, to Apply, and back to the search field. The highlighted row stays put, and the arrow keys carry on from it.',
  initial: { highlight: 1, ticked: [] },
  beats: [
    [900, {}],
    [560, { ticked: [1], keys: ['↵'] }],
    [360, { highlight: 2, keys: ['↓'] }],
    [800, { ticked: [1, 2], keys: ['↵'] }],
    [900, { focus: 'clear', keys: ['Tab'] }],
    [1000, { focus: 'apply', keys: ['Tab'] }],
    [1300, { focus: undefined, keys: ['Tab'] }],
    [1500, { highlight: 3, keys: ['↓'] }],
  ],
  restAt: 3,
  lens: {
    size: [270, 300],
    frame: [720, 440],
    minScale: 0.56,
    perspective: 1300,
    lift: 12,
    blur: 0.6,
  },
  camera: ({ focus }) => ({
    target: [128, focus ? 176 : 140],
    at: [50, 47],
    rotate: [8, 30, -3],
    scale: focus ? 1.42 : 1.2,
    focus: focus ? [50, 58, 300, 190] : [50, 46, 330, 270],
    light: '90% 10%',
  }),
  view: ({ ticked, highlight, focus }) => (
    <>
      <Button size="sm" open>
        <Icon name="filter" />
        Status
      </Button>
      <Popup instant className="left-0 top-[42px] w-[250px]">
        <div className={cn(focus && '[&_.caret]:!hidden')}>
          <Input placeholder="Filter statuses…" />
        </div>
        <List>
          <Group>
            {statuses.slice(1).map(({ name, color, progress }, i) => (
              <Row
                key={name}
                highlighted={highlight === i}
                checked={!!ticked?.includes(i)}
              >
                <span className="flex items-center gap-2">
                  <StatusIcon color={color} progress={progress} />
                  {name}
                </span>
              </Row>
            ))}
          </Group>
        </List>
        <div className="flex gap-2 p-2.5">
          <FooterButton focused={focus === 'clear'}>Clear</FooterButton>
          <FooterButton primary focused={focus === 'apply'}>
            Apply
          </FooterButton>
        </div>
      </Popup>
    </>
  ),
})
