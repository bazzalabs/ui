import type { NextConfig } from 'next'

type Redirects = Awaited<ReturnType<NonNullable<NextConfig['redirects']>>>

const to = (source: string, destination: string) => ({
  source,
  destination,
  permanent: false,
})

/** A page's older address, also as markdown. */
const moved = (from: string, now: string) => [
  to(from, now),
  to(`${from}.:extension(mdx?)`, now.replace(/(?=#)|$/, '.:extension')),
]

/** The menus that had a page for the styled menu and one for the primitive. */
const hadTwoPages = ['dropdown-menu', 'command-menu', 'suggestion-menu']

/** The Filters pages there were, and the new one that has what each was about. */
const oldFilters = {
  introduction: '',
  installation: '/quick-start',
  examples: '',
  blocks: '',
  'components/filter': '/filter-bar',
  'core/overview': '',
  'core/anatomy': '/filter-bar',
  'core/concepts': '',
  'column-builder': '/columns',
  instance: '/state',
  'state-management': '/state',
  'faceted-values': '/options#show-counts-and-ranges',
  'option-columns': '/options',
  actions: '/state#change-filters-from-code',
  'filtering-data': '/browser',
  i18n: '/languages',
  'integrations/tanstack-table': '/tanstack-table',
  'integrations/nuqs': '/state#keep-filters-in-the-url',
}

/** Every address the site used to have. */
export const redirects: Redirects = [
  to('/docs', '/docs/introduction'),
  ...moved('/docs/intro', '/docs/introduction'),
  ...moved('/docs/getting-started', '/docs/get-started'),
  to('/llms.mdx/docs/:path+', '/docs/:path+.md'),
  ...moved('/docs/components', '/docs/introduction'),
  ...moved('/docs/primitives', '/docs/introduction'),
  to('/filters', '/docs/filters'),
  ...moved('/docs/data-table-filter', '/docs/filters/upgrade'),
  ...Object.entries(oldFilters).flatMap(([page, now]) =>
    moved(`/docs/filters/${page}`, `/docs/filters${now}`),
  ),
  ...hadTwoPages.flatMap((menu) => [
    ...moved(`/docs/components/${menu}`, `/docs/${menu}`),
    to(`/docs/primitives/${menu}`, `/docs/${menu}?styles=unstyled`),
    // As markdown, a page shows both.
    to(`/docs/primitives/${menu}.:extension(mdx?)`, `/docs/${menu}.:extension`),
    ...['', '/primitives'].flatMap((tier) =>
      moved(`/docs${tier}/${menu}/api-reference`, `/docs/reference/${menu}`),
    ),
  ]),
  to('/changelog', '/changelog/latest'),
  to('/changelog/latest', '/changelog/2025-05-05-v0.2'),
  to('/chat', 'https://discord.gg/KJatePVVxu'),
  to('/feedback', 'https://bazzaui.userjot.com'),
]
