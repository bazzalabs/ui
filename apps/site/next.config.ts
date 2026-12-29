import { join } from 'node:path'
import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'

const config: NextConfig = {
  turbopack: { root: join(import.meta.dirname, '../..') },
  // Next already allows localhost, where portless serves the site. `bun run
  // dev:tailnet` shares it on the tailnet through devdoor, which sets this.
  allowedDevOrigins: process.env.DEVDOOR_HOST ? [process.env.DEVDOOR_HOST] : [],
  // Next would write its own instructions into an AGENTS.md here.
  agentRules: false,
  experimental: { agentUpgrade: false },
  redirects: async () => [
    // Until the landing page is here.
    { source: '/', destination: '/docs/introduction', permanent: false },
    { source: '/docs', destination: '/docs/introduction', permanent: false },
    // The page's old name, also as markdown.
    {
      source: '/docs/intro',
      destination: '/docs/introduction',
      permanent: false,
    },
    {
      source: '/docs/intro.:extension(mdx?)',
      destination: '/docs/introduction.:extension',
      permanent: false,
    },
  ],
}

export default createMDX()(config)
