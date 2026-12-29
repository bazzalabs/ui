import { z } from 'zod'
import { menus } from './menus'

/** The frontmatter of every page in `content/docs`. */
export const pageMeta = z.strictObject({
  title: z.string().min(1),
  /** Also the page's line in `llms.txt`. */
  summary: z.string().min(1),
  /** A private page isn't in production, unless `SHOW_PRIVATE_PAGES=true`. */
  audience: z.enum(['public', 'private']).default('public'),
  kind: z.enum(['tutorial', 'component', 'guide', 'concept']),
  /** The menus the page is about: its `covers` are read for each of them. */
  menus: z.array(z.enum(menus)).default([]),
  /** The parts, props and functions it explains, as code names them. */
  covers: z.array(
    z
      .string()
      .regex(
        /^[\w.]+$/,
        'Name a part, prop or function as code does, like Item.keywords',
      ),
  ),
})

export type PageMeta = z.infer<typeof pageMeta>

/** The components a page may use, besides `<kbd>`. */
export const pageComponents = [
  'Example',
  'Install',
  'Styled',
  'Tab',
  'Tabs',
  'Unstyled',
] as const

/** The frontmatter of every entry in `content/changelog`. */
export const changelogMeta = z.strictObject({
  title: z.string().min(1),
  publishedAt: z.coerce.date(),
  /** The picture a link to the entry shows. */
  ogImageUrl: z.string().min(1),
})

export interface NavGroup {
  readonly title: string
  /**
   * Page addresses without `/docs/`. A page under another one, as
   * `video-player/captions` is under `video-player`, shows only while that one is open.
   */
  readonly pages: readonly string[]
  /** Other addresses, after the pages. */
  readonly links?: readonly { readonly title: string; readonly url: string }[]
}

/** A page's name, which its address ends in, from its path in `content/docs`. */
export const pageName = (file: string) => file.replace(/\.mdx$/, '')
