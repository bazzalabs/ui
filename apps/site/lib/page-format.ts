import { z } from 'zod'

/** The frontmatter of every page in `content/docs`. */
export const pageMeta = z.strictObject({
  title: z.string().min(1),
  /** Also the page's line in `llms.txt`. */
  summary: z.string().min(1),
  /** A private page isn't in production, unless `SHOW_PRIVATE_PAGES=true`. */
  audience: z.enum(['public', 'private']).default('public'),
})

export type PageMeta = z.infer<typeof pageMeta>

export interface NavGroup {
  readonly title: string
  /** Page addresses without the leading `/docs/`. */
  readonly pages: readonly string[]
}
