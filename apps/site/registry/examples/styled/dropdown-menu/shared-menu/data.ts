export interface Issue {
  id: string
  title: string
}

export const issues: Issue[] = [
  { id: 'invite-emails', title: 'Invite emails arrive twice' },
  { id: 'dark-mode', title: 'Add a dark mode' },
  { id: 'export', title: 'Export issues as CSV' },
]
