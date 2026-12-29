import type { TOCItemType } from 'fumadocs-core/toc'
import { defineCollections } from 'fumadocs-mdx/macro'
import { nav, unlisted } from '@/content/nav'
import { arrange, showsPrivatePages } from './arrange'
import { mdxOptions } from './mdx-options'
import { changelogMeta, pageMeta } from './page-format'

const docs = defineCollections({
  type: 'doc',
  dir: 'content/docs',
  files: ['**/*.mdx'],
  schema: pageMeta,
  mdxOptions,
  postprocess: {
    includeProcessedMarkdown: { headingIds: false, output: 'function' },
  },
})

const changelog = defineCollections({
  type: 'doc',
  dir: 'content/changelog',
  files: ['*.mdx'],
  schema: changelogMeta,
  mdxOptions,
})

const written = docs.entries.map((content) => ({
  // A folder in parentheses only groups files, and `index` is its folder's page.
  name: content.info.path
    .replace(/\.mdx$/, '')
    .replace(/\([^/]+\)\//g, '')
    .replace(/\/index$/, ''),
  content,
}))

export const { sidebar, findPage, pageParams, placeOf } = arrange(
  nav,
  unlisted,
  written,
  showsPrivatePages(process.env),
)

export type Page = NonNullable<ReturnType<typeof findPage>>

export const changelogEntries = changelog.entries.map((content) => {
  const slug = content.info.path.replace(/\.mdx$/, '')
  return { slug, url: `/changelog/${slug}`, content }
})

/**
 * A page's title where it stands alone, with what it's about when other pages
 * have the same one: "API Reference / Select", "Select (primitive)".
 */
export function fullTitle({ name, tier, content }: Page) {
  const { title } = content
  const [folder = '', ...rest] = name.split('/')
  if (rest.length === 0)
    return tier === content.tiers?.[0] ? title : `${title} (primitive)`
  const subject = folder
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
  return subject.startsWith(title) ? title : `${title} / ${subject}`
}

type Outline = readonly TOCItemType[]

/** The sections a page has in its tier. */
export async function outlineOf({ tier, content }: Page): Promise<Outline> {
  const toc = (await content.load())._exports.toc as
    | Outline
    | ((props: object) => Outline)
  return typeof toc === 'function' ? toc({ tier }) : toc
}
