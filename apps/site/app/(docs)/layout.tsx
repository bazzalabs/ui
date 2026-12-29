import { type ReactNode, useId } from 'react'
import { Shell, type SidebarPage } from '@/components/shell'
import { SkipLink } from '@/components/skip-link'
import { type Page, sidebar } from '@/lib/source'

/** What the sidebar, which runs in the browser, needs of the pages with one name. */
function toSidebar(pages: readonly Page[]): SidebarPage[] {
  const names = [...new Set(pages.map(({ name }) => name))]
  const parentOf = (name: string) =>
    names.find((other) => name.startsWith(`${other}/`))
  const describe = (name: string): SidebarPage[] => {
    const at = pages.filter((page) => page.name === name)
    const [first] = at
    if (!first) return []
    return [
      {
        name,
        title: first.content.title,
        urls: at.map(({ url }) => url),
        isPrivate: first.content.audience === 'private',
        under: names
          .filter((other) => parentOf(other) === name)
          .flatMap(describe),
      },
    ]
  }
  return names.filter((name) => !parentOf(name)).flatMap(describe)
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
