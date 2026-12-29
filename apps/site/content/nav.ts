import type { NavGroup } from '@/lib/page-format'
import { entries } from '@/lib/reference'

/** The sidebar. Every page in `content/docs` is here or in `unlisted`. */
export const nav: readonly NavGroup[] = [
  {
    title: 'Basics',
    pages: [
      'introduction',
      'installation',
      'styling',
      'composition',
      'feedback',
    ],
    links: [{ title: 'Changelog', url: '/changelog/latest' }],
  },
  {
    title: 'Menus',
    pages: [
      'choose-a-menu',
      'dropdown-menu',
      'command-menu',
      'suggestion-menu',
      'select',
      'context-menu',
      'combobox',
    ],
  },
  {
    title: 'Menu guides',
    pages: [
      'menus/items',
      'menus/checkboxes-and-radios',
      'menus/submenus',
      'menus/subpages',
      'menus/search',
      'menus/opening-and-closing',
      'menus/placement',
      'menus/focus',
      'menus/keyboard',
      'menus/accessibility',
      'menus/styling-and-animation',
      'menus/large-lists',
      'menus/trees',
      'menus/forms',
      'menus/data-first',
      'menus/deep-search',
      'menus/loading-rows',
    ],
  },
  {
    title: 'Video',
    pages: [
      'video-player',
      'video-player/controls',
      'video-player/seek-bar',
      'video-player/captions',
      'video-player/sources',
      'video-player/state',
      'video-player/keyboard',
      'video-player/styling',
    ],
  },
  {
    title: 'Filters',
    pages: [
      'filters/introduction',
      'filters/quick-start',
      'filters/columns',
      'filters/options',
      'filters/operators',
      'filters/build-the-bar',
      'filters/filter-data',
      'filters/tanstack-table',
      'filters/server',
      'filters/state',
      'filters/actions',
      'filters/counts-and-ranges',
      'filters/translate',
      'filters/styling',
      'filters/upgrade',
    ],
  },
  {
    title: 'API reference',
    pages: entries.map(({ name }) => `reference/${name}`),
  },
]

/** Pages that keep their address but aren't in the sidebar or `llms.txt`. */
export const unlisted: readonly string[] = ['components']
