import { APP_SIZE, type AppState, AppWindow } from '../../demo-app/app-window'
import { defineScene, PRESS } from '../../scene/types'
import { REST } from '../cut-scene'
import type { TakeApart } from '../types'
import { MENU, SUBMENU } from './selectors'

const scene = defineScene<AppState>({
  label:
    'Ship’s inbox. The filter menu opens. Claude and GPT are picked under Model, then Failed under Subagents.',
  initial: {},
  beats: [
    [700, { pointer: 'filter-button' }],
    PRESS,
    [500, { menuOpen: true }],
    [650, { pointer: 'field-model', highlight: 'model', submenu: 'model' }],
    [420, { pointer: 'option-claude@0.09', highlight: 'claude' }],
    PRESS,
    [800, { models: ['claude'] }],
    [420, { pointer: 'option-gpt@0.09', highlight: 'gpt' }],
    PRESS,
    [1000, { models: ['claude', 'gpt'] }],
    [
      600,
      {
        pointer: 'field-subagents',
        highlight: 'subagents',
        submenu: 'subagents',
      },
    ],
    [420, { pointer: 'option-failed@0.09', highlight: 'failed' }],
    PRESS,
    [1100, { failed: 'includes' }],
  ],
  lens: { size: APP_SIZE, frame: [1300, 680], minScale: 0.5, lift: 40 },
  camera: ({ menuOpen }) =>
    menuOpen
      ? {
          target: [430, 230],
          at: [52, 50],
          rotate: [20, -27, 6],
          scale: 1.6,
          focus: [51, 50, 420, 290],
        }
      : {
          target: [330, 250],
          at: [52, 52],
          rotate: [26, -22, 7],
          scale: 1.6,
          focus: [46, 50, 480, 290],
        },
  view: (state) => <AppWindow state={state} />,
})

/** What the hook keeps while the filters above are in use. */
const HookValue = () => (
  <div className="whitespace-nowrap px-4 py-3 font-mono text-[11px] leading-[19px]">
    {[
      { column: 'model', operator: 'is any of', values: "'claude', 'gpt'" },
      { column: 'subagents', operator: 'include', values: "'failed'" },
    ].map(({ column, operator, values }) => (
      <div key={column}>
        {'{'} columnId: '{column}',
        <br />
        &nbsp;&nbsp;operator: '{operator}',
        <br />
        &nbsp;&nbsp;values: [{values}] {'},'}
      </div>
    ))}
  </div>
)

/** The filter bar and its menu, with the rows they filter at the bottom. */
export const filterBar: TakeApart = {
  scene,
  plan: {
    rotate: [54, -32],
    cuts: [
      { id: 'app', find: REST, height: -160, on: null, leaves: true },
      {
        id: 'rows',
        find: '[data-target^="chat-"]',
        height: 0,
        on: null,
        yours: true,
        grow: 6,
      },
      {
        id: 'hook',
        place: ({ rows }) => rows!,
        height: 104,
        on: 'rows',
        view: <HookValue />,
      },
      {
        id: 'menu',
        find: MENU,
        nth: 0,
        height: 196,
        on: null,
        radius: 14,
        solid: true,
      },
      {
        id: 'submenu',
        find: SUBMENU,
        height: 270,
        on: 'menu',
        radius: 14,
        solid: true,
      },
      {
        id: 'button',
        find: '[data-target="filter-button"]',
        height: 340,
        on: null,
        radius: 9,
        solid: true,
      },
      {
        id: 'chips',
        find: '.sidebar-chips',
        height: 340,
        on: null,
        radius: 10,
        outline: true,
        grow: 3,
      },
    ],
    callouts: [
      {
        name: 'Filter.List',
        on: 'chips',
        side: 'left',
        does: 'Draws each filter in use.',
      },
      {
        name: 'useDataTableFilters',
        on: 'hook',
        side: 'left',
        does: 'Keeps the filters as plain data. Save them, or put them in the URL.',
      },
      {
        name: 'Your list',
        on: 'rows',
        side: 'left',
        yours: true,
        does: 'Or a table, or a chart. It only shows the rows that match.',
      },
      {
        name: 'Filter.Trigger',
        on: 'button',
        side: 'left',
        does: 'Opens the menu.',
      },
      {
        name: 'Filter.Menu',
        on: 'menu',
        side: 'right',
        does: 'Built from your columns, with search included.',
      },
    ],
  },
}

/** A line of code, how far it's set in, and the callout of the part it makes. */
export type CodeLine = { code: string; indent?: number; callout?: string }
export const filterBarCode: CodeLine[] = [
  {
    code: 'const bar = useDataTableFilters({',
    callout: 'useDataTableFilters',
  },
  {
    code: "strategy: 'client', data, columnsConfig,",
    indent: 1,
    callout: 'useDataTableFilters',
  },
  { code: '})', callout: 'useDataTableFilters' },
  { code: '' },
  { code: '<Filter.Provider {...bar}>' },
  { code: '<Filter.Root>', indent: 1 },
  { code: '<Filter.Menu />', indent: 2, callout: 'Filter.Menu' },
  { code: '<Filter.List>', indent: 2, callout: 'Filter.List' },
  { code: '' },
  { code: '<YourList filters={bar.filters} />', callout: 'Your list' },
]
