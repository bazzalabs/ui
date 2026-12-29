import Link from 'next/link'
import type { ReactNode } from 'react'
import { markdownUrl } from '@/lib/markdown'
import { type Page, placeOf } from '@/lib/source'
import { CopyPage } from './copy'
import { Topbar } from './topbar'

/** The bar above a page. */
export function PageBar({
  page,
  children,
}: {
  page: Page
  children?: ReactNode
}) {
  const { section, parent } = placeOf(page)
  return (
    <Topbar
      trail={[section, parent?.content.title, page.content.title].filter(
        (step) => step !== undefined,
      )}
    >
      {children}
      <CopyPage url={markdownUrl(page)} />
    </Topbar>
  )
}

/** The links under a page, to those on each side of it. */
export function PageTurn({ page }: { page: Page }) {
  const { previous, next } = placeOf(page)
  return (
    <nav className="turn" aria-label="Previous and next page">
      {previous && (
        <Link className="turn-link" href={previous.url} rel="prev">
          <span className="turn-label">Previous</span>
          {previous.content.title}
        </Link>
      )}
      {next && (
        <Link className="turn-link" href={next.url} rel="next">
          <span className="turn-label">Next</span>
          {next.content.title}
        </Link>
      )}
    </nav>
  )
}
