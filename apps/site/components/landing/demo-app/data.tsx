import type { ReactNode } from 'react'
import { Icon, type IconName } from '../icons'
import {
  type ChatState,
  type Model,
  ModelMark,
  modelIds,
  models,
  type Repo,
  RepoMark,
  repoIds,
  repos,
} from './marks'

type SubagentState = 'working' | 'finished' | 'failed' | 'stopped'
export type Chat = {
  id: string
  title: string
  state: ChatState
  repo: Repo
  model: Model
  subagents: SubagentState[]
  ago: string
}
/** The chat that's open. */
export const CURRENT_CHAT = 'search'
// biome-ignore format: a table reads better with a chat to a line
export const chats: Chat[] = [
  { id: 'record', title: 'Record the new filter menu', state: 'reply', repo: 'bazza', model: 'claude', subagents: ['finished'], ago: '2m' },
  { id: 'search', title: 'Search menus before they load', state: 'needed', repo: 'bazza', model: 'claude', subagents: ['working', 'finished'], ago: '6m' },
  { id: 'pair', title: 'Pair a phone once, reach every device', state: 'needed', repo: 'ship', model: 'gpt', subagents: ['failed'], ago: '11m' },
  { id: 'focus', title: 'Restore focus when a menu closes', state: 'reply', repo: 'bazza', model: 'gpt', subagents: [], ago: '14m' },
  { id: 'roles', title: 'Split roles into smaller permissions', state: 'draft', repo: 'admin', model: 'gemini', subagents: ['working'], ago: '18m' },
  { id: 'settle', title: 'Settle a chat when its work merges', state: 'reply', repo: 'ship', model: 'claude', subagents: ['finished'], ago: '25m' },
  { id: 'narrow', title: 'Fix the sidebar in narrow windows', state: 'failed', repo: 'ship', model: 'gpt', subagents: ['failed'], ago: '31m' },
  { id: 'rows', title: 'Keep rows still while a menu loads', state: 'needed', repo: 'bazza', model: 'gemini', subagents: ['finished'], ago: '44m' },
  { id: 'export', title: 'Export invoices as a spreadsheet', state: 'reply', repo: 'admin', model: 'claude', subagents: [], ago: '1h' },
  { id: 'captions', title: 'Write the captions guide', state: 'reply', repo: 'bazza', model: 'claude', subagents: ['failed'], ago: '2h' },
  { id: 'tray', title: 'Show running chats in the menu bar', state: 'needed', repo: 'ship', model: 'claude', subagents: ['working'], ago: '3h' },
  { id: 'audit', title: 'Record who changed each setting', state: 'draft', repo: 'admin', model: 'gpt', subagents: ['finished'], ago: '5h' },
  { id: 'first', title: 'Open the first menu faster', state: 'reply', repo: 'bazza', model: 'gpt', subagents: ['finished'], ago: '2d' },
  { id: 'relay', title: 'Retire the old relay', state: 'needed', repo: 'ship', model: 'gemini', subagents: [], ago: '3d' },
]

export const subagentStates: {
  id: SubagentState
  name: string
  icon: IconName
  color?: string
}[] = [
  { id: 'working', name: 'Working', icon: 'play', color: 'blue-text' },
  { id: 'finished', name: 'Finished', icon: 'check', color: 'accent' },
  { id: 'failed', name: 'Failed', icon: 'error', color: 'red-text' },
  { id: 'stopped', name: 'Stopped', icon: 'stop' },
]

type Field = { id: string; name: string; icon: IconName }
/** The filter menu's fields under their headings. */
export const filterFields: { heading: string; fields: Field[] }[] = [
  {
    heading: 'Agents',
    fields: [
      { id: 'model', name: 'Model', icon: 'model' },
      { id: 'subagents', name: 'Subagents', icon: 'agent' },
    ],
  },
  {
    heading: 'Place',
    fields: [
      { id: 'device', name: 'Device', icon: 'device' },
      { id: 'repo', name: 'Repository', icon: 'repo' },
    ],
  },
  {
    heading: 'Pull request',
    fields: [{ id: 'pr', name: 'Pull request', icon: 'pull-request' }],
  },
  {
    heading: 'Time and content',
    fields: [
      { id: 'last', name: 'Last activity', icon: 'history' },
      { id: 'title', name: 'Title', icon: 'text' },
    ],
  },
]

type Option = { name: string; icon: ReactNode }
const option = (name: string, icon: IconName, color?: string): Option => ({
  name,
  icon: <Icon name={icon} color={color} />,
})
/** The submenus a deep search for “mi” reaches, and their rows. The first is already loaded. */
export const searchedSubmenus: { name: string; rows: Option[] }[] = [
  {
    name: 'Needs you for',
    rows: [
      option('Question', 'question', 'orange-text'),
      option('Permission ask', 'access', 'orange-text'),
      option('Failure', 'error', 'red-text'),
      option('Reply', 'chat', 'orange-text'),
    ],
  },
  {
    name: 'Model',
    rows: modelIds.map((id) => ({
      name: models[id],
      icon: <ModelMark model={id} />,
    })),
  },
  {
    name: 'Repository',
    rows: repoIds.map((id) => ({
      name: repos[id].name,
      icon: <RepoMark repo={id} />,
    })),
  },
  {
    name: 'Device',
    rows: [
      option('MacBook Pro', 'device'),
      option('Mac mini', 'device'),
      option('Linux box', 'device'),
    ],
  },
]
export const isFound = (name: string) => name.toLowerCase().includes('mi')
/** What the search finds in each of them. */
export const searchResults = searchedSubmenus.map((submenu) =>
  submenu.rows
    .filter(({ name }) => isFound(name))
    .map((row) => ({ ...row, submenu: submenu.name })),
)
