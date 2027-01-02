import type { NavGroup } from './page-format'

/** The pages a sidebar has, with those in the sidebars it opens. */
export const pagesIn = (nav: readonly NavGroup[]): string[] =>
  nav.flatMap(({ pages }) =>
    pages.flatMap((page) => {
      if (typeof page === 'string') return page
      // A line that opens a sidebar leads to the first page in there.
      if (page.groups) return pagesIn(page.groups)
      return page.reference ? [page.page, page.reference] : page.page
    }),
  )

/** Throws unless every page is named exactly once in `nav`, so none is left out of the sidebar by accident. */
export function checkNav(
  nav: readonly NavGroup[],
  pages: readonly string[],
): void {
  const named = pagesIn(nav)
  const problems = [
    ...named
      .filter((page) => !pages.includes(page))
      .map((page) => `"${page}" isn't a page in content/docs`),
    ...pages
      .filter((page) => !named.includes(page))
      .map((page) => `the page "${page}" is missing`),
    ...named
      .filter((page, index) => named.indexOf(page) !== index)
      .map((page) => `"${page}" is there more than once`),
  ]
  if (problems.length > 0)
    throw new Error(`content/nav.ts: ${problems.join('; ')}`)
}
