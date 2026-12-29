import type { Menu } from '@/components/menu-icons'

export const GITHUB = 'https://github.com/kianbazza/ui'

/** Every docs page the landing page links to. */
export const docs = {
  start: '/docs/introduction',
  filters: '/docs/filters/introduction',
  'dropdown-menu': '/docs/components/dropdown-menu',
  'command-menu': '/docs/components/command-menu',
  'suggestion-menu': '/docs/components/suggestion-menu',
  select: '/docs/select',
  'context-menu': '/docs/context-menu',
  combobox: '/docs/combobox',
} satisfies Record<Menu | 'start' | 'filters', string>

export const installCommand = (name: string) =>
  `npx shadcn@latest add https://ui.bazza.dev/r/${name}`
