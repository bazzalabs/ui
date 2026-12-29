import { Icon } from '../icons'
import { List, Popup, Row, Separator, Spinner } from '../kit'
import { type BaseState, defineScene, PRESS } from '../scene/types'
import { Avatar, crew, nameOf } from './people'

type State = BaseState & {
  highlight?: 'assignee'
  open?: boolean
  loaded?: boolean
  personHighlight?: number
  picked?: boolean
}

/* Rows that load when their submenu opens. */
export const asyncNodes = defineScene<State>({
  label: 'Opening the Assignee submenu shows a loading mark, then four people.',
  initial: {},
  beats: [
    [700, {}],
    [420, { pointer: 'assignee@0.5', highlight: 'assignee' }],
    [1250, { open: true }],
    [900, { loaded: true }],
    [520, { pointer: 'person-1@0.5', personHighlight: 1 }],
    PRESS,
    [1800, { picked: true }],
  ],
  restAt: 4,
  lens: {
    size: [400, 260],
    frame: [510, 400],
    minScale: 0.56,
    perspective: 1300,
    lift: 26,
    blur: 0.6,
  },
  camera: ({ open }) => ({
    target: [open ? 192 : 130, 118],
    at: [50, 47],
    rotate: [40, 0, 22],
    scale: open ? 1.16 : 1.36,
    focus: open ? [56, 48, 270, 190] : [50, 46, 250, 190],
    light: '85% 0%',
  }),
  view: ({ highlight, open, loaded, personHighlight, picked }) => (
    <>
      <Popup instant className="left-0 top-[20px] w-[190px]">
        <List className="!py-1.5">
          <Row submenu icon={<Icon name="check-circle" />}>
            Status
          </Row>
          <Row
            target="assignee"
            submenu
            highlighted={highlight === 'assignee'}
            submenuOpen={open}
            icon={<Icon name="user" />}
          >
            Assignee
          </Row>
          <Row submenu icon={<Icon name="label" />}>
            Labels
          </Row>
          <Separator />
          <Row icon={<Icon name="clock" />}>Due date…</Row>
        </List>
      </Popup>
      {open && (
        <Popup sub className="left-[194px] top-[46px] w-[190px]">
          <List className="!py-1.5">
            {loaded ? (
              crew.map((person, i) => (
                <Row
                  key={person}
                  target={`person-${i}`}
                  highlighted={personHighlight === i}
                  selected={!!picked && i === 1}
                  className="!h-[38px]"
                >
                  <span className="flex items-center gap-2.5">
                    <Avatar person={person} />
                    {nameOf(person)}
                  </span>
                </Row>
              ))
            ) : (
              <div className="grid h-[76px] place-items-center">
                <Spinner className="size-5" />
              </div>
            )}
          </List>
        </Popup>
      )}
    </>
  ),
})
