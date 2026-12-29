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
  to('/filters', '/docs/data-table-filter'),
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
