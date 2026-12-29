import { Button, Input, List, Popup, Row } from '../kit'
import { type BaseState, defineScene } from '../scene/types'

type State = BaseState & {
  open?: boolean
  query?: string
  highlight?: string
  value?: string
}

const branches = [
  'canary',
  'captions',
  'filter-menu',
  'focus-return',
  'menu-search',
  'seek-slider',
]

export const hiddenInput = defineScene<State>({
  label:
    'Typing in an open select brings in a search field and narrows the branches.',
  initial: {},
  beats: [
    [1000, { open: true, highlight: 'canary' }],
    [260, { query: 's', highlight: 'menu-search' }],
    [260, { query: 'se' }],
    [1700, {}],
    [1200, { open: false, value: 'menu-search', query: '', keys: ['↵'] }],
  ],
  restAt: 3,
  lens: {
    size: [260, 270],
    frame: [520, 380],
    perspective: 1100,
    lift: 10,
  },
  camera: ({ query }) => ({
    target: [130, query ? 92 : 136],
    at: [50, 50],
    rotate: [8, 28, 0],
    scale: query ? 1.75 : 1.36,
    focus: query ? [48, 50, 230, 170] : [50, 50, 280, 260],
  }),
  view: ({ open, query = '', highlight, value }) => (
    <div className="absolute left-[50px] top-[14px]">
      <div className="relative w-fit">
        <Button className="justify-start" open={open}>
          <span
            className={value ? undefined : 'text-foreground'}
            style={{ minWidth: 126 }}
          >
            {value ?? 'Pick a branch…'}
          </span>
        </Button>
        {open && (
          <Popup
            style={{ left: 'calc(50% - 100px)', top: 'calc(100% + 8px)' }}
            origin="50% 0"
            className="w-[200px]"
          >
            {query && (
              <Input
                className="max-h-9 min-h-9"
                value={query}
                placeholder="Branches…"
              />
            )}
            <List>
              {branches
                .filter((branch) => branch.includes(query))
                .map((branch) => (
                  <Row
                    key={branch}
                    highlighted={highlight === branch}
                    selected={value === branch}
                  >
                    {branch}
                  </Row>
                ))}
            </List>
          </Popup>
        )}
      </div>
    </div>
  ),
})
