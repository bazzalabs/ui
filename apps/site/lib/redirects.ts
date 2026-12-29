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

export const redirects: Redirects = [
  to('/docs', '/docs/introduction'),
  ...moved('/docs/intro', '/docs/introduction'),
  to('/llms.mdx/docs/:path+', '/docs/:path+.md'),
  to('/docs/primitives', '/docs/components'),
  to('/filters', '/docs/data-table-filter'),
  // A menu's page is in a tier.
  ...['dropdown-menu', 'command-menu', 'suggestion-menu'].flatMap((menu) => [
    ...moved(`/docs/${menu}`, `/docs/components/${menu}`),
    ...moved(
      `/docs/${menu}/api-reference`,
      `/docs/primitives/${menu}/api-reference`,
    ),
  ]),
  to('/changelog', '/changelog/latest'),
  to('/changelog/latest', '/changelog/2025-05-05-v0.2'),
  to('/chat', 'https://discord.gg/KJatePVVxu'),
  to('/feedback', 'https://bazzaui.userjot.com'),
]
