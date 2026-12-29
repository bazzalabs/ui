import { checkNav } from './nav'
import type { NavGroup, PageMeta } from './page-format'

interface Arrangeable {
  /** Its path in `content/docs`, without the extension. */
  readonly name: string
  readonly content: Pick<PageMeta, 'audience'>
}

/**
 * The pages a reader may open, in the sidebar's order. Everything that lists or
 * serves pages reads them from here, so a hidden page is hidden everywhere.
 */
export function arrange<Page extends Arrangeable>(
  nav: readonly NavGroup[],
  written: readonly Page[],
  showPrivate: boolean,
) {
  checkNav(
    nav,
    written.map(({ name }) => name),
  )
  const pages = new Map(
    written
      .filter(({ content }) => showPrivate || content.audience !== 'private')
      .map((page) => [page.name, page]),
  )
  const sidebar = nav
    .map((group) => ({
      title: group.title,
      pages: group.pages.flatMap((name) => pages.get(name) ?? []),
    }))
    .filter((group) => group.pages.length > 0)
  const inOrder = sidebar.flatMap(({ title: section, pages }) =>
    pages.map((page) => ({ section, page })),
  )
  return {
    sidebar,
    /** The page at an address's segments. */
    findPage: (slug: readonly string[]) => pages.get(slug.join('/')),
    /** `generateStaticParams` for a route that serves every page. */
    pageParams: () =>
      inOrder.map(({ page }) => ({ slug: page.name.split('/') })),
    /** A page's section, and the pages on each side of it. */
    placeOf: ({ name }: Page) => {
      const at = inOrder.findIndex(({ page }) => page.name === name)
      return {
        section: inOrder[at]?.section,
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
