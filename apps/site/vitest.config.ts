import { join } from 'node:path'
import { fumadocsMdx } from 'fumadocs-mdx/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [fumadocsMdx()],
  resolve: { alias: { '@': join(import.meta.dirname) } },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    // Some compile the packages or render every page, beside other suites in CI.
    testTimeout: 30_000,
  },
})
