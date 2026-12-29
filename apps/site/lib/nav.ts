import type { NavGroup } from './page-format'

/** Throws unless `nav` names every page exactly once, so a page can't be published without a place in the sidebar. */
export function checkNav(
  nav: readonly NavGroup[],
  pages: readonly string[],
): void {
  const listed = nav.flatMap((group) => group.pages)
  const problems = [
    ...listed
      .filter((page) => !pages.includes(page))
      .map(
        (page) =>
          `"${page}" is in nav.ts but content/docs/${page}.mdx doesn't exist`,
      ),
    ...pages
      .filter((page) => !listed.includes(page))
      .map((page) => `content/docs/${page}.mdx isn't in nav.ts`),
    ...listed
      .filter((page, index) => listed.indexOf(page) !== index)
      .map((page) => `"${page}" is in nav.ts more than once`),
  ]
  if (problems.length > 0)
    throw new Error(`content/nav.ts: ${problems.join('; ')}`)
}
