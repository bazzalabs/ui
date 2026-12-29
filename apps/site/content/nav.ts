import type { NavGroup } from '@/lib/page-format'
import { entries } from '@/lib/reference'

/** The sidebar. Every page in `content/docs` is here or in `unlisted`. */
export const nav: readonly NavGroup[] = [
  {
    title: 'Basics',
    pages: ['introduction', 'installation', 'feedback'],
    links: [{ title: 'Changelog', url: '/changelog/latest' }],
  },
  {
    title: 'Menus',
    pages: [
      'dropdown-menu',
      'command-menu',
      'suggestion-menu',
      'select',
      'context-menu',
      'combobox',
    ],
  },
  { title: 'Menu guides', pages: ['menus/items', 'menus/search'] },
  { title: 'Video', pages: ['video-player'] },
  {
    title: 'Filters',
    pages: [
      'filters/introduction',
      'filters/installation',
      'filters/examples',
      'filters/blocks',
      'filters/components/filter',
      'filters/core/anatomy',
      'filters/core/concepts',
      'filters/column-builder',
      'filters/instance',
      'filters/state-management',
      'filters/faceted-values',
      'filters/option-columns',
      'filters/columns',
      'filters/operators',
      'filters/actions',
      'filters/filtering-data',
      'filters/i18n',
      'filters/integrations/tanstack-table',
      'filters/integrations/nuqs',
    ],
  },
  {
    title: 'API reference',
    pages: entries.map(({ name }) => `reference/${name}`),
  },
]

/** Pages that keep their address but aren't in the sidebar or `llms.txt`. */
export const unlisted: readonly string[] = [
  'components',
  'data-table-filter',
  'filters/quick-start',
  'filters/core/overview',
]
