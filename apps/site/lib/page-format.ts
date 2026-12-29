import { z } from 'zod'

/** The two forms a menu ships in: styled components, and the primitives under them. */
export const tiers = ['components', 'primitives'] as const
export type Tier = (typeof tiers)[number]

/** The frontmatter of every page in `content/docs`. */
export const pageMeta = z.strictObject({
  title: z.string().min(1),
  /** Also the page's line in `llms.txt`. */
  summary: z.string().min(1),
  /** A private page isn't in production, unless `SHOW_PRIVATE_PAGES=true`. */
  audience: z.enum(['public', 'private']).default('public'),
  /** A page with tiers has an address for each, `/docs/<tier>/<page>`, instead of `/docs/<page>`. */
  tiers: z.array(z.enum(tiers)).nonempty().optional(),
})

export type PageMeta = z.infer<typeof pageMeta>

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
   * `select/api-reference` is under `select`, shows only while that one is open.
   */
  readonly pages: readonly string[]
  /** Other addresses, after the pages. */
  readonly links?: readonly { readonly title: string; readonly url: string }[]
}
