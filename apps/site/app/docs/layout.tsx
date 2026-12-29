import { type ReactNode, useId } from 'react'
import { Shell } from '@/components/shell'
import { SkipLink } from '@/components/skip-link'
import { sidebar } from '@/lib/source'

/** What the sidebar, which runs in the browser, needs of each page. */
const sections = sidebar.map(({ title, pages }) => ({
  title,
  pages: pages.map(({ name, url, content }) => ({
    name,
    url,
    title: content.title,
  })),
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
