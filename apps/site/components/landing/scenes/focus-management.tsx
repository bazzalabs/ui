import { cn } from '@/lib/utils'
import { Icon } from '../icons'
import { Input, List, Popup, Row } from '../kit'
import { type BaseState, defineScene } from '../scene/types'
import { Avatar, crew, nameOf } from './people'

type State = BaseState & {
  /** The menu whose search field has the cursor. */
  focus?: 'menu' | 'submenu'
  open?: boolean
  highlight?: number
  personHighlight?: number
  query?: string
}

const fields = [
  { name: 'Status', icon: 'check-circle' },
  { name: 'Assignee', icon: 'user' },
  { name: 'Labels', icon: 'label' },
  { name: 'Project', icon: 'folder' },
] as const

const SearchField = ({
  focused,
  ...input
}: {
  focused: boolean
  value?: string
  placeholder: string
}) => (
  <div
    className={cn(
      'rounded-t-[inherit] transition-colors duration-200',
      focused
        ? 'bg-[color-mix(in_srgb,var(--pen)_13%,transparent)] [&_.caret]:!w-[2px] [&_.caret]:!animate-none [&_.caret]:!bg-[var(--pen)]'
        : '[&_.caret]:!hidden',
    )}
  >
    <Input {...input} />
  </div>
)

/* What the menus do: keys take the cursor into a submenu as they open it, the mouse takes it to
   whichever menu it's over, and moving between rows never takes it. */
export const focusManagement = defineScene<State>({
  label:
    'The cursor starts in the first menu’s search field and stays there while the highlight moves. The right arrow opens Assignee and the cursor is in its field, where “ma” is typed. The mouse goes back to the first menu and the cursor is there again. Then it returns to the submenu, and so does the cursor.',
  initial: { focus: 'menu', highlight: 0 },
  beats: [
    [1100, {}],
    [650, { highlight: 1, keys: ['↓'] }],
    [650, { highlight: 2, keys: ['↓'] }],
    [650, { highlight: 1, keys: ['↑'] }],
    [1000, { open: true, focus: 'submenu', personHighlight: 0, keys: ['→'] }],
    [170, { query: 'm' }],
    [1100, { query: 'ma' }],
    [1500, { pointer: 'field-1@0.55', focus: 'menu' }],
    [1700, { pointer: 'person-1@0.45', focus: 'submenu', personHighlight: 1 }],
  ],
  restAt: 7,
  lens: {
    size: [440, 270],
    frame: [640, 440],
    minScale: 0.56,
    perspective: 1300,
    lift: 22,
    blur: 0.6,
  },
  camera: ({ open, focus }) => ({
    target: open ? [212, 118] : [150, 98],
    at: [50, 48],
    rotate: [22, 18, -5],
    scale: open ? 1.32 : 1.4,
    focus: focus === 'submenu' ? [60, 48, 330, 230] : [44, 46, 330, 230],
    light: '30% 0%',
  }),
  view: ({ focus, open, highlight, personHighlight, query = '' }) => (
    <>
      <Popup instant className="left-0 top-0 w-[208px]">
        <SearchField focused={focus === 'menu'} placeholder="Change…" />
        <List>
          {fields.map(({ name, icon }, i) => (
            <Row
              key={name}
              target={`field-${i}`}
              submenu
              highlighted={highlight === i}
              submenuOpen={!!open && name === 'Assignee'}
              icon={<Icon name={icon} />}
            >
              {name}
            </Row>
          ))}
        </List>
      </Popup>
      {open && (
        <Popup sub className="left-[212px] top-[44px] w-[208px]">
          <SearchField
            focused={focus === 'submenu'}
            value={query}
            placeholder="Assign to…"
          />
          <List>
            {crew
              .filter((person) => person.startsWith(query))
              .map((person, i) => (
                <Row
                  key={person}
                  target={`person-${i}`}
                  highlighted={personHighlight === i}
                  className="!h-[36px]"
                >
                  <span className="flex items-center gap-2.5">
                    <Avatar person={person} />
                    {nameOf(person)}
                  </span>
                </Row>
              ))}
          </List>
        </Popup>
      )}
    </>
  ),
})
