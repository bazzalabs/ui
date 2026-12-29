export interface Issue {
  id: string
  title: string
  status: string
  assignee: string
  labels: string[]
  /** In hours. */
  estimate: number
  dueDate: Date
  isBlocked: boolean
}

const today = new Date()
/** A day at midnight, so many days from today. */
const inDays = (days: number) =>
  new Date(today.getFullYear(), today.getMonth(), today.getDate() + days)

export const issues: Issue[] = [
  {
    id: '1',
    title: 'Menu closes while scrolling',
    status: 'todo',
    assignee: 'maya',
    labels: ['bug'],
    estimate: 3,
    dueDate: inDays(1),
    isBlocked: false,
  },
  {
    id: '2',
    title: 'Add a dark theme',
    status: 'in-progress',
    assignee: 'jonas',
    labels: ['feature', 'design'],
    estimate: 8,
    dueDate: inDays(6),
    isBlocked: false,
  },
  {
    id: '3',
    title: 'Search misses accents',
    status: 'todo',
    assignee: 'aiko',
    labels: ['bug', 'search'],
    estimate: 2,
    dueDate: inDays(3),
    isBlocked: true,
  },
  {
    id: '4',
    title: 'Export issues as CSV',
    status: 'done',
    assignee: 'maya',
    labels: ['feature'],
    estimate: 5,
    dueDate: inDays(-4),
    isBlocked: false,
  },
  {
    id: '5',
    title: 'Redraw the empty state',
    status: 'done',
    assignee: 'jonas',
    labels: ['design'],
    estimate: 1,
    dueDate: inDays(-9),
    isBlocked: false,
  },
  {
    id: '6',
    title: 'Rank results by title first',
    status: 'in-progress',
    assignee: 'aiko',
    labels: ['search'],
    estimate: 13,
    dueDate: inDays(12),
    isBlocked: true,
  },
]

export const statuses = [
  { value: 'todo', label: 'Todo' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]
export const people = [
  { value: 'aiko', label: 'Aiko' },
  { value: 'jonas', label: 'Jonas' },
  { value: 'maya', label: 'Maya' },
]
export const labels = [
  { value: 'bug', label: 'Bug' },
  { value: 'design', label: 'Design' },
  { value: 'feature', label: 'Feature' },
  { value: 'search', label: 'Search' },
]
