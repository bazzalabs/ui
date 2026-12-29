import { z } from 'zod'
import { menus } from './menus'

/** The two forms a menu ships in: styled components, and the primitives under them. */
export const tiers = ['components', 'primitives'] as const
export type Tier = (typeof tiers)[number]

const onEveryPage = {
  title: z.string().min(1),
  /** Also the page's line in `llms.txt`. */
  summary: z.string().min(1),
  /** A private page isn't in production, unless `SHOW_PRIVATE_PAGES=true`. */
  audience: z.enum(['public', 'private']).default('public'),
}

/** The frontmatter of a page written to `content/STYLE.md`. Having a `kind` is what makes it one. */
export const newPageMeta = z.strictObject({
  ...onEveryPage,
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
  tiers: z.undefined().optional(),
})

/** The components a new page may use, besides `<kbd>`. */
export const pageComponents = [
  'Example',
  'Install',
  'Styled',
  'Tab',
  'Tabs',
  'Unstyled',
] as const

/** The frontmatter of a page that's still to be rewritten. */
const oldPageMeta = z.strictObject({
  ...onEveryPage,
  /** A page with tiers has an address for each, `/docs/<tier>/<page>`, instead of `/docs/<page>`. */
  tiers: z.array(z.enum(tiers)).nonempty().optional(),
  kind: z.undefined().optional(),
})

/** The frontmatter of every page in `content/docs`. */
export const pageMeta = z.union([newPageMeta, oldPageMeta])

export type PageMeta = z.infer<typeof pageMeta>
export type NewPageMeta = z.infer<typeof newPageMeta>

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
   * Page addresses without `/docs/` and the tier. A page under another one, as
   * `select/styling` is under `select`, shows only while that one is open.
   */
  readonly pages: readonly string[]
  /** Other addresses, after the pages. */
  readonly links?: readonly { readonly title: string; readonly url: string }[]
}

/** A page's name, which its address ends in, from its path in `content/docs`. A folder in parentheses only groups files, and `index` is its folder's page. */
export const pageName = (file: string) =>
  file
    .replace(/\.mdx$/, '')
    .replace(/\([^/]+\)\//g, '')
    .replace(/\/index$/, '')

export const frontmatterOf = (source: string) =>
  /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(source)?.[1] ?? ''

/** Whether a page's file is written to the guide. */
export const isNew = (source: string) => /^kind:/m.test(frontmatterOf(source))
