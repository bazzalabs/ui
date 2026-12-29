import type { NavGroup, NavPage } from '@/lib/page-format'

/** A menu's own page, with its API reference as a tab. */
const menu = (page: string): NavPage => ({
  page,
  reference: `reference/${page}`,
})

/** The first page of a component's sidebar. Its headings stay out, so the list under it doesn't move as you open it. */
const overview = (page: string): NavPage => ({
  page,
  label: 'Overview',
  headings: false,
})

/**
 * The two layers of the sidebar: all of bazza/ui, and then all there is about
 * the component you open. Every page in `content/docs` is here once.
 */
export const nav: readonly NavGroup[] = [
  {
    title: 'Start here',
    pages: [
      { page: 'introduction', label: 'Introduction' },
      'get-started',
      'build-a-menu',
    ],
  },
  {
    title: 'Components',
    pages: [
      {
        page: 'menus',
        icon: 'menus',
        groups: [
          {
            pages: [
              overview('menus'),
              menu('dropdown-menu'),
              menu('context-menu'),
              menu('command-menu'),
              menu('suggestion-menu'),
              menu('select'),
              menu('combobox'),
            ],
          },
          {
            title: 'Items',
            pages: [
              'menus/actions-and-links',
              'menus/checkboxes-and-radios',
              'menus/submenus',
              'menus/subpages',
              'menus/trees',
            ],
          },
          {
            title: 'Search and data',
            pages: [
              'menus/search',
              'menus/deep-search',
              'menus/items-from-data',
              'menus/loading-items',
              'menus/large-lists',
            ],
          },
          {
            title: 'Behaviour',
            pages: [
              'menus/opening-and-closing',
              'menus/placement',
              'menus/keyboard',
              'menus/accessibility',
              'menus/forms',
            ],
          },
          {
            title: 'Customize',
            pages: ['menus/styling', 'menus/your-own-parts'],
          },
          {
            title: 'API reference',
            pages: ['reference/loaders', 'reference/kbd'],
          },
        ],
      },
      {
        page: 'filters',
        icon: 'filter',
        groups: [
          {
            pages: [
              overview('filters'),
              'filters/quick-start',
              { page: 'filters/upgrade', label: 'Upgrade' },
            ],
          },
          {
            title: 'Columns',
            pages: ['filters/columns', 'filters/options', 'filters/operators'],
          },
          {
            title: 'The bar',
            pages: [
              'filters/filter-bar',
              'filters/styling',
              'filters/languages',
            ],
          },
          {
            title: 'State and rows',
            pages: [
              'filters/state',
              'filters/browser',
              'filters/server',
              'filters/tanstack-table',
            ],
          },
          {
            title: 'API reference',
            pages: [
              'reference/filters-component',
              'reference/filters',
              'reference/tanstack-table',
            ],
          },
        ],
      },
      {
        page: 'video-player',
        icon: 'video',
        groups: [
          { pages: [overview('video-player')] },
          {
            title: 'Controls',
            pages: [
              'video-player/buttons-and-sliders',
              'video-player/seek-bar',
              'video-player/captions',
              'video-player/keyboard',
            ],
          },
          {
            title: 'The player',
            pages: [
              'video-player/sources',
              'video-player/state',
              'video-player/styling',
            ],
          },
          { title: 'API reference', pages: ['reference/video-player'] },
        ],
      },
    ],
  },
  {
    title: 'More',
    pages: ['feedback'],
    links: [{ title: 'Changelog', url: '/changelog/latest' }],
  },
]
