import { Icon, type IconName } from '../icons'
import { Input, List, Popup, Row } from '../kit'
import { type BaseState, type Beat, defineScene } from '../scene/types'

type State = BaseState & { query?: string }

const commands = {
  star: { name: 'Star project', icon: 'favorite' },
  status: { name: 'Set status', icon: 'check-circle' },
  theme: { name: 'Switch theme', icon: 'dashboard', alias: 'dark, light' },
  settings: { name: 'Settings', icon: 'settings' },
  signOut: { name: 'Sign out', icon: 'external-link' },
  newTask: { name: 'New task', icon: 'compose' },
  link: { name: 'Copy link', icon: 'link' },
} satisfies Record<string, { name: string; icon: IconName; alias?: string }>
type Command = keyof typeof commands

/** In the order the library's `commandScore` ranks them. */
const ranked: Record<string, Command[]> = {
  '': ['newTask', 'status', 'star', 'link', 'theme'],
  s: ['status', 'star', 'theme', 'settings', 'signOut'],
  st: ['star', 'status', 'theme', 'settings', 'signOut'],
  sts: ['status', 'star', 'settings'],
  d: ['theme'],
  da: ['theme'],
  dar: ['theme'],
  dark: ['theme'],
}

/* The best match first. */
export const fuzzySearch = defineScene<State>({
  label:
    'Typing “sts” puts Set status first. Typing “dark” finds Switch theme.',
  initial: {},
  beats: [
    [1000, {}],
    [240, { query: 's' }],
    [900, { query: 'st' }],
    [1700, { query: 'sts' }],
    [650, { query: '' }],
    ...['d', 'da', 'dar'].map((query): Beat<State> => [130, { query }]),
    [2000, { query: 'dark' }],
  ],
  restAt: 4,
  lens: {
    size: [320, 260],
    frame: [470, 400],
    minScale: 0.56,
    perspective: 850,
    lift: 14,
    blur: 0.6,
  },
  camera: () => ({
    target: [160, 126],
    at: [50, 47],
    rotate: [32, 0, 0],
    scale: 1.12,
    focus: [50, 40, 290, 190],
    light: '50% -10%',
  }),
  view: ({ query = '' }) => (
    <Popup instant className="left-0 top-0 h-[252px] w-[320px] !rounded-[18px]">
      <Input
        className="!max-h-12 !min-h-12 !text-[15px]"
        value={query}
        placeholder="Type a command…"
      />
      <List className="!py-1.5">
        {ranked[query]!.map((id, i) => {
          const command = commands[id]
          return (
            <Row
              key={id}
              highlighted={i === 0}
              className="!h-[38px] !gap-3 !text-[14px]"
              icon={<Icon name={command.icon} size={16} />}
              right={
                'alias' in command && (
                  <span className="ml-auto text-[12px] text-muted-foreground">
                    {command.alias}
                  </span>
                )
              }
            >
              {command.name}
            </Row>
          )
        })}
      </List>
    </Popup>
  ),
})
