import { type ReactNode, useId } from 'react'
import { Shell, type SidebarPage } from '@/components/shell'
import { SkipLink } from '@/components/skip-link'
import { type Page, sidebar } from '@/lib/source'

/** What the sidebar, which runs in the browser, needs of the pages. */
function toSidebar(pages: readonly Page[]): SidebarPage[] {
  const parentOf = ({ name }: Page) =>
    pages.find((other) => name.startsWith(`${other.name}/`))
  const describe = (page: Page): SidebarPage => ({
    name: page.name,
    title: page.content.title,
    url: page.url,
    isPrivate: page.content.audience === 'private',
    under: pages.filter((other) => parentOf(other) === page).map(describe),
  })
  return pages.filter((page) => !parentOf(page)).map(describe)
}

const sections = sidebar.map(({ title, pages, links = [] }) => ({
  title,
  links,
  pages: toSidebar(pages),
}))

export default function DocsLayout({ children }: { children: ReactNode }) {
  const content = useId()
  return (
    <>
      <SkipLink to={content} />
      <Shell sections={sections} content={content}>
        {children}
      </Shell>
    </>
  )
}
