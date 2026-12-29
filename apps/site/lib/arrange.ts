import type { IconName } from '@/components/icons'
import { checkNav } from './nav'
import type { NavGroup, NavPage, PageMeta } from './page-format'

interface Written {
  /** Its path in `content/docs`. */
  readonly name: string
  readonly content: Pick<PageMeta, 'audience' | 'title'>
}

/** A page at its address. */
type At<Page> = Page & { readonly url: string }

/** A line of the sidebar. */
export interface Entry<Page> {
  /** What the sidebar and the links under a page call it. */
  readonly label: string
  readonly icon?: IconName
  readonly page: At<Page>
  /** The page of its API reference, which is a tab beside it. */
  readonly reference?: At<Page>
  /** Whether the sidebar lists its headings while it's open. */
  readonly showsHeadings: boolean
  /** The sidebar it opens. Its own page is the first in there. */
  readonly groups?: readonly Group<Page>[]
}

export interface Group<Page> {
  readonly title?: string
  readonly entries: readonly Entry<Page>[]
  readonly links: readonly { readonly title: string; readonly url: string }[]
}

/** A page in the order you'd read them all, and the component whose sidebar it's in. */
interface Listed<Page> {
  readonly entry: Entry<Page>
  readonly layer?: Entry<Page>
  readonly group?: string
}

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

  const groupsOf = (groups: readonly NavGroup[]): readonly Group<Page>[] =>
    groups
      .map(({ title, pages, links = [] }) => ({
        title,
        entries: pages.flatMap((page) =>
          entryOf(typeof page === 'string' ? { page } : page),
        ),
        links,
      }))
      .filter(({ entries }) => entries.length > 0)

  function entryOf({
    page: name,
    label,
    icon,
    reference,
    headings = true,
    groups,
  }: NavPage): Entry<Page> | [] {
    const page = byName.get(name)
    if (!page) return []
    return {
      label: label ?? page.content.title,
      icon,
      page,
      reference: reference ? byName.get(reference) : undefined,
      showsHeadings: headings,
      groups: groups && groupsOf(groups),
    }
  }

  const groups = groupsOf(nav)
  const inOrder: Listed<Page>[] = groups.flatMap(({ title, entries }) =>
    entries.flatMap((entry) =>
      entry.groups
        ? entry.groups.flatMap((inside) =>
            inside.entries.map((page) => ({
              entry: page,
              layer: entry,
              group: inside.title,
            })),
          )
        : [{ entry, group: title }],
    ),
  )
  return {
    groups,
    inOrder,
    /** The page at an address's segments after `/docs/`. */
    findPage: (slug: readonly string[]) => byName.get(slug.join('/')),
    /** `generateStaticParams` for a route that serves every page. */
    pageParams: () =>
      [...byName.keys()].map((name) => ({ slug: name.split('/') })),
    /** The component a page belongs to, its own line, and the pages on each side of it. */
    around: (name: string) => {
      const at = inOrder.findIndex(
        ({ entry: { page, reference } }) =>
          page.name === name || reference?.name === name,
      )
      return {
        layer: inOrder[at]?.layer,
        entry: inOrder[at]?.entry,
        previous: inOrder[at - 1],
        next: at < 0 ? undefined : inOrder[at + 1],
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
