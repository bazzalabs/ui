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
  to(`${from}.:extension(mdx?)`, `${now}.:extension`),
]

/** The menus whose old page has an address in each tier. */
const inTiers = ['dropdown-menu', 'command-menu', 'suggestion-menu']

/** The Filters pages there were, and the new one that has what each was about. */
const oldFilters = {
  installation: 'quick-start',
  examples: 'introduction',
  blocks: 'introduction',
  'components/filter': 'build-the-bar',
  'core/overview': 'introduction',
  'core/anatomy': 'build-the-bar',
  'core/concepts': 'introduction',
  'column-builder': 'columns',
  instance: 'state',
  'state-management': 'state',
  'faceted-values': 'counts-and-ranges',
  'option-columns': 'options',
  'filtering-data': 'filter-data',
  i18n: 'translate',
  'integrations/tanstack-table': 'tanstack-table',
  'integrations/nuqs': 'state',
}

/**
 * Every address the site used to have. A menu's one new page takes the place of
 * the two its old page has, so `isNew` says which pages in `content/docs` are new.
 */
export const redirects = (isNew: (page: string) => boolean): Redirects => [
  to('/docs', '/docs/introduction'),
  ...moved('/docs/intro', '/docs/introduction'),
  ...moved('/docs/getting-started', '/docs/installation'),
  to('/llms.mdx/docs/:path+', '/docs/:path+.md'),
  to('/docs/primitives', '/docs/components'),
  to('/filters', '/docs/filters/introduction'),
  // It has a link for whoever still has that older component.
  ...moved('/docs/data-table-filter', '/docs/filters/introduction'),
  ...Object.entries(oldFilters).flatMap(([page, now]) =>
    moved(`/docs/filters/${page}`, `/docs/filters/${now}`),
  ),
  ...inTiers.flatMap((menu) => [
    ...(isNew(menu)
      ? [
          ...moved(`/docs/components/${menu}`, `/docs/${menu}`),
          to(`/docs/primitives/${menu}`, `/docs/${menu}?styles=unstyled`),
          // As markdown, a page shows both.
          to(
            `/docs/primitives/${menu}.:extension(mdx?)`,
            `/docs/${menu}.:extension`,
          ),
        ]
      : moved(`/docs/${menu}`, `/docs/components/${menu}`)),
    ...['', '/primitives'].flatMap((tier) =>
      moved(`/docs${tier}/${menu}/api-reference`, `/docs/reference/${menu}`),
    ),
  ]),
  to('/changelog', '/changelog/latest'),
  to('/changelog/latest', '/changelog/2025-05-05-v0.2'),
  to('/chat', 'https://discord.gg/KJatePVVxu'),
  to('/feedback', 'https://bazzaui.userjot.com'),
]
