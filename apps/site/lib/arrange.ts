import { checkNav } from './nav'
import type { NavGroup, PageMeta, Tier } from './page-format'

interface Written {
  /** Its path in `content/docs`, without what isn't in its address. */
  readonly name: string
  readonly content: Pick<PageMeta, 'audience' | 'tiers'>
}

/** A page at one of its addresses. */
type At<Page> = Page & {
  readonly url: string
  readonly tier?: Tier
  /** The address that stands for all of the page's own. */
  readonly canonical: string
}

function addresses<Page extends Written>(page: Page): At<Page>[] {
  const { name, content } = page
  const url = `/docs/${name}`
  if (!content.tiers) return [{ ...page, url, canonical: url }]
  const canonical = `/docs/${content.tiers[0]}/${name}`
  return content.tiers.map((tier) => ({
    ...page,
    tier,
    url: `/docs/${tier}/${name}`,
    canonical,
  }))
}

/**
 * The pages a reader may open, in the sidebar's order. Everything that lists or
 * serves pages reads them from here, so a hidden page is hidden everywhere.
 */
export function arrange<Page extends Written>(
  nav: readonly NavGroup[],
  unlisted: readonly string[],
  written: readonly Page[],
  showPrivate: boolean,
) {
  checkNav(
    nav,
    unlisted,
    written.map(({ name }) => name),
  )
  const pages = written
    .filter(({ content }) => showPrivate || content.audience !== 'private')
    .flatMap(addresses)
  const byUrl = new Map(pages.map((page) => [page.url, page]))
  const sidebar = nav
    .map((group) => ({
      ...group,
      pages: group.pages.flatMap((name) =>
        pages.filter((page) => page.name === name),
      ),
    }))
    .filter(({ pages }) => pages.length > 0)
  const inOrder = sidebar.flatMap(({ title: section, pages }) =>
    pages.map((page) => ({ section, page })),
  )
  return {
    sidebar,
    /** The page at an address's segments after `/docs/`. */
    findPage: (slug: readonly string[]) => byUrl.get(`/docs/${slug.join('/')}`),
    /** `generateStaticParams` for a route that serves every page. */
    pageParams: () =>
      pages.map(({ url }) => ({ slug: url.split('/').slice(2) })),
    /** A page's section, the page it's under, and the pages on each side of it. An unlisted page has none. */
    placeOf: ({ name, url, tier: own = 'components' }: At<Page>) => {
      const inTier = inOrder.filter(({ page: { tier = own } }) => tier === own)
      const at = inTier.findIndex(({ page }) => page.url === url)
      if (at < 0) return {}
      return {
        section: inTier[at]?.section,
        parent: inTier.find(({ page }) => name.startsWith(`${page.name}/`))
          ?.page,
        previous: inTier[at - 1]?.page,
        next: inTier[at + 1]?.page,
      }
    },
  }
}

/** Whether pages with `audience: private` are shown: always in development and on previews. */
export const showsPrivatePages = (
  env: Readonly<Record<string, string | undefined>>,
) =>
  env.SHOW_PRIVATE_PAGES === 'true' ||
  env.NODE_ENV !== 'production' ||
  env.VERCEL_ENV === 'preview'
