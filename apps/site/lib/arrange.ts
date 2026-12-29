import { checkNav } from './nav'
import type { NavGroup, PageMeta } from './page-format'

interface Written {
  /** Its path in `content/docs`. */
  readonly name: string
  readonly content: Pick<PageMeta, 'audience'>
}

/** A page at its address. */
type At<Page> = Page & { readonly url: string }

/**
 * The pages a reader may open, in the sidebar's order. Everything that lists or
 * serves pages reads them from here, so a hidden page is hidden everywhere.
 */
export function arrange<Page extends Written>(
  nav: readonly NavGroup[],
  written: readonly Page[],
  showPrivate: boolean,
) {
  checkNav(
    nav,
    written.map(({ name }) => name),
  )
  const byName = new Map(
    written
      .filter(({ content }) => showPrivate || content.audience !== 'private')
      .map((page): [string, At<Page>] => [
        page.name,
        { ...page, url: `/docs/${page.name}` },
      ]),
  )
  const sidebar = nav
    .map((group) => ({
      ...group,
      pages: group.pages.flatMap((name) => byName.get(name) ?? []),
    }))
    .filter(({ pages }) => pages.length > 0)
  const inOrder = sidebar.flatMap(({ title: section, pages }) =>
    pages.map((page) => ({ section, page })),
  )
  return {
    sidebar,
    /** The page at an address's segments after `/docs/`. */
    findPage: (slug: readonly string[]) => byName.get(slug.join('/')),
    /** `generateStaticParams` for a route that serves every page. */
    pageParams: () =>
      [...byName.keys()].map((name) => ({ slug: name.split('/') })),
    /** A page's section, the page it's under, and the pages on each side of it. */
    placeOf: ({ name }: At<Page>) => {
      const at = inOrder.findIndex(({ page }) => page.name === name)
      return {
        section: inOrder[at]?.section,
        parent: inOrder.find(({ page }) => name.startsWith(`${page.name}/`))
          ?.page,
        previous: inOrder[at - 1]?.page,
        next: inOrder[at + 1]?.page,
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
