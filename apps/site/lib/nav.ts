import type { NavGroup } from './page-format'

/** Throws unless every page is named exactly once, in `nav` or in `unlisted`, so none is left out of the sidebar by accident. */
export function checkNav(
  nav: readonly NavGroup[],
  unlisted: readonly string[],
  pages: readonly string[],
): void {
  const named = [...nav.flatMap((group) => group.pages), ...unlisted]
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
