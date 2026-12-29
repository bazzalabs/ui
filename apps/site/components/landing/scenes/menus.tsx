/* The six menus, one still picture each: its own things in it, its own camera and its own light. */
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icon, type IconName } from '../icons'
import {
  Button,
  Caret,
  Group,
  GroupLabel,
  Input,
  Kbd,
  List,
  Popup,
  Row,
  Separator,
} from '../kit'
import { type Camera, defineScene, type Lens, type Scene } from '../scene/types'
import { Avatar, nameOf, type Person, StatusIcon, statuses } from './people'

const still = (
  label: string,
  {
    camera,
    view,
    ...lens
  }: Pick<Lens, 'size'> &
    Partial<Lens> & {
      camera: Omit<Camera, 'at'> & Partial<Camera>
      view: ReactNode
    },
): Scene =>
  defineScene({
    label,
    initial: {},
    beats: [],
    lens: {
      frame: [430, 366],
      perspective: 1200,
      lift: 16,
      blur: 0.55,
      ...lens,
    },
    camera: () => ({ at: [50, 47], ...camera }),
    view: () => view,
  })

const castShadow = { boxShadow: 'var(--pop-cast)' }

export const dropdownMenu = still(
  'A dropdown menu with a submenu of statuses open',
  {
    size: [360, 260],
    camera: {
      target: [184, 126],
      rotate: [10, -26, 3],
      scale: 1.06,
      focus: [50, 48, 300, 210],
      light: '20% 5%',
    },
    view: (
      <>
        <Button size="sm" open>
          Edit task
          <Icon name="chevron-down" size={12} />
        </Button>
        <Popup instant className="left-0 top-[42px] w-[180px]">
          <Input placeholder="Change…" />
          <List>
            <Group>
              <Row submenu submenuOpen icon={<Icon name="check-circle" />}>
                Status
              </Row>
              <Row submenu icon={<Icon name="user" />}>
                Assignee
              </Row>
              <Row submenu icon={<Icon name="label" />}>
                Labels
              </Row>
            </Group>
            <Separator />
            <Group>
              <Row icon={<Icon name="clock" />}>Due date…</Row>
            </Group>
          </List>
        </Popup>
        <Popup instant sub className="left-[184px] top-[76px] w-[176px]">
          <List>
            <Group>
              <GroupLabel first>Status</GroupLabel>
              {statuses.map(({ name, color, progress }) => (
                <Row
                  key={name}
                  highlighted={name === 'In review'}
                  selected={name === 'In progress'}
                >
                  <span className="flex items-center gap-2">
                    <span>
                      <StatusIcon color={color} progress={progress} />
                    </span>
                    {name}
                  </span>
                </Row>
              ))}
            </Group>
          </List>
        </Popup>
      </>
    ),
  },
)

const invoices = [
  { customer: 'Acme', amount: '$1,200' },
  { customer: 'Northwind', amount: '$840' },
  { customer: 'Globex', amount: '$2,310' },
  { customer: 'Initech', amount: '$95' },
  { customer: 'Umbrella', amount: '$460' },
  { customer: 'Hooli', amount: '$1,075' },
]
const invoiceRow = 'flex h-9 items-center justify-between px-[18px]'

/** Opened on a row of a table, over its empty middle, so the menu's edge never cuts a word. */
export const contextMenu = still(
  'A context menu opened on a row of a table of invoices',
  {
    size: [372, 256],
    frame: [500, 366],
    lift: 28,
    camera: {
      target: [186, 130],
      at: [50, 48],
      rotate: [38, 0, -20],
      scale: 1.13,
      focus: [50, 47, 290, 200],
      light: '50% 0%',
    },
    view: (
      <>
        <div
          className="absolute left-0 top-0 w-[372px] overflow-hidden rounded-[16px] border text-[14px] text-foreground"
          style={castShadow}
        >
          <div className={cn(invoiceRow, 'text-[13px] text-muted-foreground')}>
            <span>Customer</span>
            <span>Amount</span>
          </div>
          {invoices.map(({ customer, amount }) => (
            <div
              key={customer}
              className={cn(
                invoiceRow,
                'border-t',
                customer === 'Northwind' && 'bg-foreground/10',
              )}
            >
              <span>{customer}</span>
              <span className="tabular-nums">{amount}</span>
            </div>
          ))}
        </div>
        <Popup instant className="left-[114px] top-[104px] w-[164px]">
          <List className="!py-1.5">
            <Group>
              <Row icon={<Icon name="view" />}>Open</Row>
              <Row highlighted icon={<Icon name="copy" />}>
                Copy link
              </Row>
              <Row icon={<Icon name="edit" />}>Edit…</Row>
              <Row submenu icon={<Icon name="external-link" />}>
                Share
              </Row>
            </Group>
            <Separator />
            <Group>
              <Row
                icon={
                  <span className="text-[var(--danger)]">
                    <Icon name="delete" />
                  </span>
                }
              >
                <span className="text-[var(--danger)]">Delete</span>
              </Row>
            </Group>
          </List>
        </Popup>
        <svg
          viewBox="0 0 16 18"
          className="absolute left-[103px] top-[92px] z-[60] w-[19px]"
          style={{
            transform: 'translateZ(30px)',
            filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / .4))',
          }}
          aria-hidden="true"
        >
          <path
            d="M1.5 1.2v13.2l3.5-3.1 2.2 5 2.5-1.1-2.2-4.9h4.6Z"
            fill="#111"
            stroke="#fff"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      </>
    ),
  },
)

const fontWeights = [
  { name: 'Light', weight: 300 },
  { name: 'Regular', weight: 400 },
  { name: 'Medium', weight: 500 },
  { name: 'Bold', weight: 700 },
  { name: 'Black', weight: 900 },
]
const textSettings = [
  { name: 'Size', value: '16 px', top: 22 },
  { name: 'Weight', value: 'Medium', top: 104 },
  { name: 'Spacing', value: 'Normal', top: 186 },
]

/** The open list lies over its field. */
export const select = still(
  'An open select of font weights, lying over its field',
  {
    size: [306, 246],
    perspective: 1000,
    lift: 34,
    camera: {
      target: [170, 122],
      rotate: [4, 32, -2],
      scale: 1.1,
      focus: [54, 47, 270, 210],
      light: '85% 10%',
    },
    view: (
      <>
        <div
          className="absolute inset-0 rounded-[18px] border"
          style={castShadow}
        >
          {textSettings.map(({ name, value, top }) => (
            <div key={name}>
              <span
                className="absolute left-5 text-[14px] text-muted-foreground"
                style={{ top: top + 9 }}
              >
                {name}
              </span>
              <span
                className="absolute left-[104px] flex h-[38px] w-[176px] items-center justify-between rounded-[10px] border bg-background px-3 text-[14px] text-foreground"
                style={{ top }}
              >
                {value}
                <Icon name="chevron-down" size={12} />
              </span>
            </div>
          ))}
        </div>
        <Popup instant className="left-[98px] top-[19px] w-[188px]">
          <List className="!py-1.5">
            <Group>
              {fontWeights.map(({ name, weight }) => (
                <Row
                  key={name}
                  highlighted={name === 'Medium'}
                  selected={name === 'Medium'}
                  className="!h-[39px]"
                >
                  <span
                    className="text-[17px] tracking-[-0.01em]"
                    style={{ fontWeight: weight }}
                  >
                    {name}
                  </span>
                </Row>
              ))}
            </Group>
          </List>
        </Popup>
      </>
    ),
  },
)

const PersonRow = ({
  person,
  team,
  highlighted,
}: {
  person: Person
  team: string
  highlighted?: boolean
}) => (
  <Row highlighted={highlighted} className="!h-[41px]">
    <span className="flex items-center gap-2.5">
      <Avatar person={person} size={28} />
      <span className="grid leading-[1.25]">
        <span className="text-[14px]">{nameOf(person)}</span>
        <span className="text-[12px] text-muted-foreground">{team}</span>
      </span>
    </span>
  </Row>
)
const picked: Person[] = ['ines', 'theo']

export const combobox = still('A combobox of people, with two already picked', {
  size: [290, 240],
  lift: 8,
  camera: {
    target: [145, 119],
    rotate: [34, 0, 16],
    scale: 1.15,
    focus: [50, 46, 270, 180],
    light: '90% 0%',
  },
  view: (
    <>
      <span className="absolute left-1 top-0 text-[13px] text-muted-foreground">
        Reviewers
      </span>
      <div
        className="absolute left-0 top-[24px] flex h-[42px] w-[290px] items-center gap-1.5 rounded-[12px] border bg-popover px-2 text-[14px] text-foreground"
        style={castShadow}
      >
        {picked.map((person) => (
          <span
            key={person}
            className="flex h-[27px] items-center gap-1.5 rounded-full bg-accent pl-1 pr-2 text-[13px]"
          >
            <Avatar person={person} size={19} />
            {nameOf(person)}
            <span className="text-muted-foreground">
              <Icon name="close" size={10} />
            </span>
          </span>
        ))}
        <span className="ml-1">
          ma
          <Caret />
        </span>
      </div>
      <Popup instant className="left-0 top-[80px] w-[290px]">
        <List className="!py-1.5">
          <Group>
            <GroupLabel first>People</GroupLabel>
            <PersonRow person="maya" highlighted team="Design" />
            <PersonRow person="marco" team="Engineering" />
          </Group>
          <Separator />
          <Group>
            <Row
              icon={<Icon name="add" size={16} />}
              className="!h-[36px] !gap-4 !px-[21px] !text-[14px]"
            >
              Invite someone…
            </Row>
          </Group>
        </List>
      </Popup>
    </>
  ),
})

const Command = ({
  name,
  icon,
  keys,
  highlighted,
}: {
  name: string
  icon: IconName
  keys: string[]
  highlighted?: boolean
}) => (
  <Row
    highlighted={highlighted}
    icon={<Icon name={icon} size={16} />}
    className="!h-10 !gap-3 !text-[14px]"
    right={
      <span className="ml-auto flex gap-1">
        {keys.map((key) => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </span>
    }
  >
    {name}
  </Row>
)

export const commandMenu = still(
  'A wide command menu with keyboard shortcuts',
  {
    size: [400, 316],
    frame: [500, 366],
    perspective: 850,
    camera: {
      target: [200, 156],
      at: [50, 46],
      rotate: [30, 0, 0],
      scale: 0.98,
      focus: [50, 42, 330, 190],
      light: '50% -10%',
    },
    view: (
      <Popup instant className="left-0 top-0 w-[400px] !rounded-[20px]">
        <Input
          className="!max-h-[52px] !min-h-[52px] !text-[16px]"
          placeholder="What do you want to do?"
        />
        <List className="!py-2">
          <Group>
            <GroupLabel first>Go to</GroupLabel>
            <Command name="Inbox" icon="inbox" keys={['G', 'I']} />
            <Command name="Settings" icon="settings" keys={['G', 'S']} />
          </Group>
          <Separator />
          <Group>
            <GroupLabel first>Do</GroupLabel>
            <Command
              name="New task"
              icon="compose"
              keys={['⌘', 'N']}
              highlighted
            />
            <Command name="Invite someone…" icon="user" keys={['⌘', 'I']} />
            <Command
              name="Switch theme"
              icon="dashboard"
              keys={['⌘', '⇧', 'L']}
            />
          </Group>
        </List>
      </Popup>
    ),
  },
)

const emoji = [
  { symbol: '🚀', name: 'rocket' },
  { symbol: '🌹', name: 'rose' },
  { symbol: '🤖', name: 'robot' },
  { symbol: '🥐', name: 'croissant' },
]

/** Above the line being typed. */
export const suggestionMenu = still(
  'A suggestion menu of emoji above the text being typed',
  {
    size: [340, 246],
    lift: 20,
    camera: {
      target: [172, 122],
      rotate: [-16, 26, 5],
      scale: 1.08,
      focus: [46, 48, 270, 200],
      light: '10% 60%',
    },
    view: (
      <>
        <Popup instant className="left-[84px] top-0 w-[196px]">
          <List className="!py-1.5">
            <Group>
              <GroupLabel first>Emoji</GroupLabel>
              {emoji.map(({ symbol, name }, i) => (
                <Row key={name} highlighted={i === 0} className="!h-[33px]">
                  <span className="flex items-center gap-2.5">
                    <span className="grid size-[22px] place-items-center text-[18px] leading-none">
                      {symbol}
                    </span>
                    <span className="text-[14px]">:{name}:</span>
                  </span>
                </Row>
              ))}
            </Group>
          </List>
        </Popup>
        <div
          className="absolute left-0 top-[186px] flex h-[58px] w-[340px] items-center rounded-[18px] border bg-popover px-4 text-[17px] text-foreground"
          style={castShadow}
        >
          It’s live! :ro
          <Caret />
          <span className="ml-auto grid size-8 place-items-center rounded-full bg-[#5e6ad2] text-white">
            <Icon name="arrow-up" size={16} />
          </span>
        </div>
      </>
    ),
  },
)
