import type { ReactNode } from 'react'
import { SidebarFor } from '@/components/menu-switch'
import { Shell, type SidebarGroup } from '@/components/shell'
import { SkipLink } from '@/components/skip-link'
import { chosenMenu } from '@/lib/asked-menu'
import { headingsFor } from '@/lib/headings'
import { groups } from '@/lib/source'

/** What the sidebar, which runs in the browser, needs of the docs. */
const toSidebar = (
  headings: Awaited<ReturnType<typeof headingsFor>>,
  from: NonNullable<(typeof groups)[number]['entries'][number]['groups']>,
): SidebarGroup[] =>
  from.map(({ title, entries, links }) => ({
    title,
    links,
    pages: entries.map(
      ({ label, icon, page, reference, showsHeadings, groups }) => ({
        name: page.name,
        title: label,
        icon,
        url: page.url,
        tab: reference?.url,
        tabHeadings: reference && headings.get(reference.name),
        headings:
          showsHeadings && !groups ? (headings.get(page.name) ?? []) : [],
        isPrivate: page.content.audience === 'private',
        groups: groups && toSidebar(headings, groups),
      }),
    ),
  }))

/** The id of `main`, which the skip link names. */
const content = 'main'

export default async function DocsLayout({
  children,
}: {
  children: ReactNode
}) {
  const menu = await chosenMenu()
  const headings = await headingsFor(menu)
  return (
    <SidebarFor menu={menu}>
      <SkipLink to={content} />
      <Shell groups={toSidebar(headings, groups)} content={content}>
        {children}
      </Shell>
    </SidebarFor>
  )
}
