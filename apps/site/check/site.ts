import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { menus } from '../lib/menus'
import { type CheckedPage, checkPage } from './page'
import type { PageProblem } from './samples'

const examples = resolve(import.meta.dirname, '../registry/examples')

/** What the rest of the site has, that pages point at. */
export interface Site {
  /** Pages that are still to be written, which others may link to. */
  readonly comingPages: ReadonlySet<string>
  /** The pages of the API reference by name, with every address on them. */
  readonly reference: ReadonlyMap<string, ReadonlySet<string>>
  /** Whether an example has a file at `<styled or unstyled>/<name>`. */
  readonly hasExample: (path: string) => boolean
}

export const hasExample = (path: string) =>
  existsSync(join(examples, path, 'index.tsx'))

/** Checks every new page, the links between them, and the examples they show. `pages` is each page's source by name. */
export function checkSite(
  pages: ReadonlyMap<string, string>,
  { comingPages, reference, hasExample }: Site,
): { checked: ReadonlyMap<string, CheckedPage>; problems: PageProblem[] } {
  const checked = new Map(
    [...pages].map(([page, source]) => [page, checkPage(source)]),
  )
  const problems = [...checked].flatMap(([page, checkedPage]) => [
    ...checkedPage.problems.map((problem) => ({ page, ...problem })),
    ...checkedPage.links.flatMap(({ line, url }) => {
      const message = brokenLink(url, page)
      return message ? [{ page, line, rule: 'link', message }] : []
    }),
    ...checkedPage.examples.flatMap(({ line, name }) =>
      missingLooks(name).map((look) => ({
        page,
        line,
        rule: 'example',
        message:
          look === 'unstyled' && hasExample(`styled/${name}`)
            ? `"${name}" has no unstyled version. Run \`bun run docs:examples\``
            : `There's no registry/examples/${look}/${name}/index.tsx`,
      })),
    ),
  ])
  return { checked, problems }

  /** A menu's example is in both looks. Any other has one, in `examples`. */
  function missingLooks(name: string) {
    const looks = menus.some((menu) => name.startsWith(`${menu}/`))
      ? ['styled', 'unstyled']
      : ['styled']
    return looks.filter((look) => !hasExample(`${look}/${name}`))
  }

  function brokenLink(url: string, from: string): string | undefined {
    if (/^https:\/\//.test(url) || url === '/' || url === '/changelog/latest')
      return
    const [address = '', anchor] = url.split('#')
    if (address !== '' && !address.startsWith('/docs/'))
      return `Link to "${url}" by its address, like /docs/menus/search, or with https://`
    const name = address === '' ? from : address.slice('/docs/'.length)
    const anchors = checked.get(name)?.anchors ?? reference.get(name)
    if (!anchors)
      return comingPages.has(name)
        ? undefined
        : `There's no page at ${address}, and check/coming-pages.ts doesn't have it`
    if (anchor && !anchors.has(anchor))
      return `${address || 'This page'} has nothing at #${anchor}`
  }
}
