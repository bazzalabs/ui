/**
 * What a sample without an `import` may use as it is: the issue tracker the
 * docs are about. A sample with imports gets the data and types from `./data`.
 *
 * Add a name when pages need it. Nothing here runs.
 */

/** A choice, as a status or a priority has it. */
export interface Choice {
  id: string
  name: string
}
export type Status = Choice
export type Priority = Choice
export interface Person extends Choice {
  email: string
  avatarUrl: string
}
export interface Label extends Choice {
  color: string
}
export interface Issue {
  id: string
  title: string
  status: Status
  priority: Priority
  assignee: Person | null
  labels: Label[]
  dueDate: Date | null
}

export declare const issues: Issue[]
export declare const statuses: Status[]
export declare const priorities: Priority[]
export declare const people: Person[]
export declare const labels: Label[]
export declare const views: Choice[]

/** The issue a menu is about, or the ones that are selected. */
export declare const issue: Issue
export declare const selectedIssues: Issue[]

// What a component keeps in state. A choice is kept by its id.
export declare const status: string
export declare const setStatus: (id: string) => void
export declare const priority: string
export declare const setPriority: (id: string) => void
export declare const assignee: string
export declare const setAssignee: (id: string) => void
export declare const labelIds: string[]
export declare const setLabelIds: (ids: string[]) => void
export declare const sort: string
export declare const setSort: (id: string) => void
export declare const view: string
export declare const setView: (id: string) => void
export declare const open: boolean
export declare const setOpen: (open: boolean) => void
export declare const search: string
export declare const setSearch: (search: string) => void

// What the app can do.
export declare const updateIssue: (id: string, changes: Partial<Issue>) => void
export declare const openIssue: (id: string) => void
export declare const createIssue: () => void
export declare const duplicateIssue: (id: string) => void
export declare const deleteIssue: (id: string) => void
export declare const archiveIssue: (id: string) => void
export declare const copyLink: (id: string) => Promise<void>
export declare const createLabel: (name: string) => Label
export declare const zoomIn: () => void
export declare const zoomOut: () => void
export declare const signOut: () => void

/** The film of the Video Player pages. */
export declare const film: {
  title: string
  src: string
  poster: string
  captions: string
  thumbnails: string
}
