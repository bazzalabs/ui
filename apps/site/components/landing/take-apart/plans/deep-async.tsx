import { motion } from 'motion/react'
import { APP_SIZE, AppWindow } from '../../demo-app/app-window'
import { isFound, searchedSubmenus, searchResults } from '../../demo-app/data'
import {
  FILTER_MENU_LEFT,
  FILTER_MENU_TOP,
  FieldRows,
} from '../../demo-app/filter-menu'
import { Input, List, Popup, Row, Spinner } from '../../kit'
import { type BaseState, defineScene } from '../../scene/types'
import { REST } from '../cut-scene'
import type { Box, Boxes, Cut, TakeApart } from '../types'
import { MENU } from './selectors'

type State = BaseState & {
  query?: string
  /** A field, or a result by its place in the list. */
  highlight?: string | number
  /** How many of the submenus on the server have answered. Unset until they're asked. */
  answered?: number
}

function SearchMenu({ query, highlight, answered }: State) {
  const waiting = answered !== undefined && answered < 3
  return (
    <Popup
      className="w-[290px]"
      style={{ left: FILTER_MENU_LEFT, top: FILTER_MENU_TOP }}
      instant
    >
      <Input
        value={query}
        placeholder="Filter by…"
        right={waiting && <Spinner />}
      />
      <List>
        {query ? (
          searchResults
            .slice(0, (answered ?? 0) + 1)
            .flat()
            .map(({ submenu, name, icon }, i) => (
              <motion.div
                key={submenu + name}
                initial={i ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18 }}
              >
                <Row highlighted={highlight === i} icon={icon} path={[submenu]}>
                  {name}
                </Row>
              </motion.div>
            ))
        ) : (
          <FieldRows highlight={`${highlight}`} />
        )}
      </List>
    </Popup>
  )
}

const scene = defineScene<State>({
  label:
    'Typing “mi” in a filter menu finds a row in Needs you for at once, then in Model, Repository and Device as each one loads.',
  initial: {},
  beats: [
    [700, { highlight: 'model' }],
    [240, { query: 'm', highlight: 0 }],
    [240, { query: 'mi' }],
    [500, { answered: 0 }],
    [600, { answered: 1 }],
    [800, { answered: 2 }],
    [1100, { answered: 3 }],
    [420, { highlight: 1, keys: ['↓'] }],
    [420, { highlight: 2, keys: ['↓'] }],
    [2200, { highlight: 3, keys: ['↓'] }],
  ],
  lens: {
    size: APP_SIZE,
    frame: [1000, 560],
    minScale: 0.5,
    lift: 46,
    perspective: 1500,
  },
  camera: ({ query }) => ({
    target: [433, query ? 175 : 235],
    at: [48, 50],
    rotate: [3, 24, 0],
    scale: query ? 1.95 : 1.7,
    focus: query ? [46, 48, 330, 300] : [46, 46, 380, 340],
  }),
  view: (state) => (
    <AppWindow state={{}}>
      <SearchMenu {...state} />
    </AppWindow>
  ),
})

/** One of the submenus the search reaches, with what it found lit. */
const SubmenuPlate = ({ index }: { index: number }) => {
  const { name, rows } = searchedSubmenus[index]!
  return (
    <>
      <div className="flex h-9 items-center border-b px-3.5 text-[13px] font-medium">
        {name}
        {index > 0 && <Spinner className="ml-auto size-3.5" />}
      </div>
      <div className="py-1">
        {rows.map((row) => {
          const found = isFound(row.name)
          return (
            <div key={row.name} style={{ opacity: found ? 1 : 0.35 }}>
              <Row highlighted={found} icon={row.icon}>
                {row.name}
              </Row>
            </div>
          )
        })}
      </div>
    </>
  )
}
const ROW_HEIGHT = 32
/** The submenus step down and to the right, from the menu's corner. */
const submenuBox = (index: number, { menu }: Boxes): Box => [
  menu![0] + 118 + index * 62,
  menu![1] + 26 + index * 24,
  192,
  44 + searchedSubmenus[index]!.rows.length * ROW_HEIGHT,
]

/** The menu, and under it the submenus its search goes through. */
export const deepAsync: TakeApart = {
  scene,
  plan: {
    rotate: [52, -30],
    cuts: [
      { id: 'app', find: REST, height: -160, on: null, leaves: true },
      ...[3, 2, 1, 0].map(
        (index): Cut => ({
          id: `submenu-${index}`,
          place: (boxes) => submenuBox(index, boxes),
          height: (3 - index) * 76,
          on: index === 3 ? null : `submenu-${index + 1}`,
          radius: 14,
          view: <SubmenuPlate index={index} />,
        }),
      ),
      {
        id: 'menu',
        find: MENU,
        height: 330,
        on: 'submenu-0',
        radius: 14,
        solid: true,
      },
      {
        id: 'input',
        find: `${MENU} > div:nth-child(1)`,
        height: 396,
        on: 'menu',
      },
    ],
    // From each result in the menu down to the row it is in its submenu.
    threads: (boxes) =>
      searchedSubmenus.map(({ rows }, index) => {
        const { menu } = boxes
        const box = submenuBox(index, boxes)
        const row = rows.findIndex(({ name }) => isFound(name))
        return [
          ['menu', menu![0] + 270, menu![1] + 60 + index * ROW_HEIGHT],
          [`submenu-${index}`, box[0] + 176, box[1] + 56 + row * ROW_HEIGHT],
        ]
      }),
    callouts: [
      {
        name: 'Input',
        on: 'input',
        side: 'left',
        does: 'One search, for every level.',
      },
      {
        name: 'deepSearch',
        on: 'menu',
        side: 'left',
        does: 'Set it on the Surface to search inside each submenu.',
      },
      {
        name: 'createQueryLoader',
        on: 'submenu-1',
        side: 'right',
        does: 'Asks your server for rows that haven’t loaded.',
      },
      {
        name: 'asyncResultBehavior',
        on: 'submenu-2',
        side: 'right',
        does: 'Show each answer as it lands, or wait for them all.',
      },
      {
        name: 'Submenu',
        on: 'submenu-3',
        side: 'right',
        does: 'Never has to be opened to be searched.',
      },
    ],
  },
}
