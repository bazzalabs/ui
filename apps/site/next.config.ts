import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'
import { isNew, pageName } from './lib/page-format'
import { redirects } from './lib/redirects'

const content = join(import.meta.dirname, 'content/docs')
// Read when the server starts, so restart it after a menu's page becomes new.
const newPages = new Set(
  globSync('**/*.mdx', { cwd: content })
    .filter((file) => isNew(readFileSync(join(content, file), 'utf8')))
    .map(pageName),
)

const config: NextConfig = {
  turbopack: { root: join(import.meta.dirname, '../..') },
  // Next already allows localhost, where portless serves the site. `bun run
  // dev:tailnet` shares it on the tailnet through devdoor, which sets this.
  allowedDevOrigins: process.env.DEVDOOR_HOST ? [process.env.DEVDOOR_HOST] : [],
  // Next would write its own instructions into an AGENTS.md here.
  agentRules: false,
  experimental: { agentUpgrade: false },
  redirects: async () => redirects((page) => newPages.has(page)),
}

export default createMDX()(config)
