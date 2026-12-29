import { LabelDot } from '../demo-app/marks'
import { Icon } from '../icons'
import { Button, Input, List, Popup, Row, Separator } from '../kit'
import { type BaseState, defineScene } from '../scene/types'
import { Avatar } from './people'

type State = BaseState & { query?: string; highlight?: number }

const results = [
  {
    submenu: 'Assignee',
    name: 'Maya',
    icon: <Avatar person="maya" size={17} />,
  },
  {
    submenu: 'Assignee',
    name: 'Marco',
    icon: <Avatar person="marco" size={17} />,
  },
  {
    submenu: 'Labels',
    name: 'Marketing',
    icon: <LabelDot color="#f76707" />,
  },
  { submenu: 'Project', name: 'Mobile app', icon: <Icon name="folder" /> },
]

/* One search, every submenu. */
export const deepSearch = defineScene<State>({
  label:
    'Typing “ma” in a task menu finds people, a label and a project, each with the submenu it’s in.',
  initial: {},
  beats: [
    [1300, {}],
    [190, { query: 'm', highlight: 0 }],
    [1300, { query: 'ma', highlight: 0 }],
    [420, { highlight: 1, keys: ['↓'] }],
    [420, { highlight: 2, keys: ['↓'] }],
    [1700, { highlight: 3, keys: ['↓'] }],
  ],
  restAt: 3,
  lens: {
    size: [300, 300],
    frame: [620, 440],
    minScale: 0.56,
    perspective: 1300,
    lift: 20,
    blur: 0.6,
  },
  camera: ({ query }) => ({
    target: [140, query ? 122 : 142],
    at: [50, 48],
    rotate: [12, -28, 4],
    scale: query ? 1.62 : 1.42,
    focus: [50, 46, 330, 240],
    light: '15% 0%',
  }),
  view: ({ query, highlight }) => (
    <>
      <Button size="sm" open>
        Edit task
        <Icon name="chevron-down" size={12} />
      </Button>
      <Popup instant className="left-0 top-[42px] w-[268px]">
        <Input value={query} placeholder="Change…" />
        {query ? (
          <List>
            {results.map(({ submenu, name, icon }, i) => (
              <Row
                key={name}
                highlighted={highlight === i}
                path={[submenu]}
                icon={icon}
              >
                {name}
              </Row>
            ))}
          </List>
        ) : (
          <List>
            <Row submenu highlighted icon={<Icon name="check-circle" />}>
              Status
            </Row>
            <Row submenu icon={<Icon name="user" />}>
              Assignee
            </Row>
            <Row submenu icon={<Icon name="label" />}>
              Labels
            </Row>
            <Row submenu icon={<Icon name="folder" />}>
              Project
            </Row>
            <Separator />
            <Row icon={<Icon name="clock" />}>Due date…</Row>
          </List>
        )}
      </Popup>
    </>
  ),
})
