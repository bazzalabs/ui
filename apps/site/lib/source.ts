import { defineCollections } from 'fumadocs-mdx/macro'
import { nav } from '@/content/nav'
import { arrange, showsPrivatePages } from './arrange'
import { mdxOptions } from './mdx-options'
import { changelogMeta, pageMeta, pageName } from './page-format'
import { entries } from './reference'
import { explainedIn, teachersOf } from './reference-data'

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

const pages = [...written, ...reference]

export const { groups, inOrder, findPage, pageParams, around } = arrange(
  nav,
  pages,
  showsPrivatePages(process.env),
)

export type Page = NonNullable<ReturnType<typeof findPage>>
type WrittenPage = Extract<Page, (typeof written)[number]>

/** Whether a page is a file in `content/docs`. */
export const isWritten = (page: Page): page is WrittenPage =>
  page.content.kind !== 'reference'

/** Every page of the docs once, its API reference right after it. */
export const allPages = inOrder.flatMap(({ entry: { page, reference } }) =>
  reference ? [page, reference] : [page],
)

const explaining = allPages
  .filter(isWritten)
  .map(({ url, content: { title, menus, covers } }) => ({
    title,
    url,
    menus,
    covers,
  }))

export const explained = explainedIn(explaining)
export const taught = teachersOf(explaining)

export const changelogEntries = changelog.entries.map((content) => {
  const slug = content.info.path.replace(/\.mdx$/, '')
  return { slug, url: `/changelog/${slug}`, content }
})

/** What a page of the reference is about, when its own name doesn't say. */
const referenceOf: Readonly<Record<string, string>> = {
  'filters-component': 'Filters API',
  filters: 'Filters API',
  'tanstack-table': 'Filters API',
  'video-player': 'Video Player API',
}

/**
 * A page's title where it stands alone, with what it's about when other pages
 * have the same one: "Styling / Filters".
 */
export function fullTitle({ name, content }: Page) {
  const { title } = content
  const [folder = '', ...rest] = name.split('/')
  if (rest.length === 0) return title
  if (folder === 'reference')
    return `${title} / ${referenceOf[rest.join('/')] ?? 'API reference'}`
  const subject = folder
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
  return subject.startsWith(title) ? title : `${title} / ${subject}`
}
