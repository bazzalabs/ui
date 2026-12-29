import { defineCollections } from 'fumadocs-mdx/macro'
import { nav } from '@/content/nav'
import { arrange, showsPrivatePages } from './arrange'
import { pageMeta } from './page-format'

const docs = defineCollections({
  type: 'doc',
  dir: 'content/docs',
  files: ['**/*.mdx'],
  schema: pageMeta,
  postprocess: { includeProcessedMarkdown: { headingIds: false } },
})

const written = docs.entries.map((content) => {
  const name = content.info.path.replace(/\.mdx$/, '')
  return { name, url: `/docs/${name}`, content }
})

export type Page = (typeof written)[number]

export const { sidebar, findPage, pageParams, placeOf } = arrange(
  nav,
  written,
  showsPrivatePages(process.env),
)
