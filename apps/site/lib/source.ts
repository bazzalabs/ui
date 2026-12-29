import { defineCollections } from 'fumadocs-mdx/macro'
import { nav } from '@/content/nav'
import { arrange, showsPrivatePages } from './arrange'
import { mdxOptions } from './mdx-options'
import { changelogMeta, pageMeta, pageName } from './page-format'
import { entries } from './reference'
import { explainedIn } from './reference-data'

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
  name: pageName(content.info.path),
  content,
}))

/** The pages made from the source of the packages. */
const reference = entries.map(({ name, title, summary }) => ({
  name: `reference/${name}`,
  content: {
    title,
    summary,
    kind: 'reference',
    audience: 'public',
  } as const,
}))

export const { sidebar, findPage, pageParams, placeOf } = arrange(
  nav,
  [...written, ...reference],
  showsPrivatePages(process.env),
)

export type Page = NonNullable<ReturnType<typeof findPage>>
type WrittenPage = Extract<Page, (typeof written)[number]>

/** Whether a page is a file in `content/docs`. */
export const isWritten = (page: Page): page is WrittenPage =>
  page.content.kind !== 'reference'

export const explained = explainedIn(
  sidebar
    .flatMap(({ pages }) => pages)
    .filter(isWritten)
    .map(({ url, content }) => ({ url, ...content })),
)

export const changelogEntries = changelog.entries.map((content) => {
  const slug = content.info.path.replace(/\.mdx$/, '')
  return { slug, url: `/changelog/${slug}`, content }
})

/**
 * A page's title where it stands alone, with what it's about when other pages
 * have the same one: "Styling / Filters".
 */
export function fullTitle({ name, content }: Page) {
  const { title } = content
  const [folder = '', ...rest] = name.split('/')
  if (rest.length === 0) return title
  const subject = folder
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
  return subject.startsWith(title) ? title : `${title} / ${subject}`
}
