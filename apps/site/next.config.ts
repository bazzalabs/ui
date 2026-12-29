import { join } from 'node:path'
import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'
import { redirects } from './lib/redirects'

const config: NextConfig = {
  turbopack: { root: join(import.meta.dirname, '../..') },
  // Next already allows localhost, where portless serves the site. `bun run
  // dev:tailnet` shares it on the tailnet through devdoor, which sets this.
  allowedDevOrigins: process.env.DEVDOOR_HOST ? [process.env.DEVDOOR_HOST] : [],
  // An example's files, and the text of a page told for one menu, are read as a
  // page is asked for, since a cookie says which version to show.
  outputFileTracingIncludes: {
    '/docs/**': ['./registry/examples/**/*', './content/**/*'],
  },
  // Next would write its own instructions into an AGENTS.md here.
  agentRules: false,
  experimental: { agentUpgrade: false },
  redirects: async () => redirects,
}

export default createMDX()(config)
