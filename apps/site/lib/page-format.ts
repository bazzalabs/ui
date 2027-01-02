import { z } from 'zod'
import type { IconName } from '@/components/icons'
import { menus } from './menus'

const names = z.array(
  z
    .string()
    .regex(
      /^[\w.]+$/,
      'Name a part, prop or function as code does, like Item.keywords',
    ),
)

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
  covers: names,
})

export type PageMeta = z.infer<typeof pageMeta>

/** The components a page may use, besides `<kbd>`. */
export const pageComponents = [
  'Example',
  'HomeCard',
  'HomeCards',
  'HomeMenus',
  'Install',
  'MenuLayers',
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

/** A page in the sidebar. As a string it's its address without `/docs/`, and has the page's title. */
export interface NavPage {
  readonly page: string
  /** What the sidebar calls it, when that's not its title. */
  readonly label?: string
  readonly icon?: IconName
  /** The page of the API reference that's a tab beside it. */
  readonly reference?: string
  /** `false` leaves its headings out of the sidebar, as for an overview. */
  readonly headings?: boolean
  /** A sidebar of its own, which takes the place of this one while you're in it. `page` is the first in it. */
  readonly groups?: readonly NavGroup[]
}

export interface NavGroup {
  /** None for the first list of a component, which is under the component's name. */
  readonly title?: string
  readonly pages: readonly (string | NavPage)[]
  /** Other addresses, after the pages. */
  readonly links?: readonly { readonly title: string; readonly url: string }[]
}

/** A page's name, which its address ends in, from its path in `content/docs`. */
export const pageName = (file: string) => file.replace(/\.mdx$/, '')
