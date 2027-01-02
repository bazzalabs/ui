import Link from 'next/link'
import type { ReactNode } from 'react'
import { urlFor } from '@/lib/chosen-menu'
import { tellGuide } from '@/lib/guides'
import { markdownUrl } from '@/lib/markdown'
import type { Menu } from '@/lib/menus'
import { around, type Page } from '@/lib/source'
import { CopyPage } from './copy'
import { Topbar } from './topbar'

/** The bar above a page. */
export function PageBar({
  page,
  menu = 'dropdown-menu',
  children,
}: {
  page: Page
  /** The menu a guide is told for. */
  menu?: Menu
  children?: ReactNode
}) {
  const { layer, entry } = around(page.name)
  const docs = { title: 'Docs', url: '/docs/introduction' }
  const isOverview = layer?.page === page
  return (
    <Topbar
      // No page is part of itself.
      parent={
        layer && !isOverview
          ? { title: layer.label, url: layer.page.url }
          : page.url === docs.url
            ? undefined
            : docs
      }
      title={(isOverview ? layer?.label : entry?.label) ?? page.content.title}
    >
      {children}
      <CopyPage
        url={
          tellGuide(page.name)
            ? urlFor(markdownUrl(page), menu)
            : markdownUrl(page)
        }
      />
    </Topbar>
  )
}

/** Under the title of a page that has an API reference, and of that reference: a way to the other. */
export function DocTabs({ page }: { page: Page }) {
  const { entry } = around(page.name)
  if (!entry?.reference) return null
  const tabs = [
    { title: 'Docs', url: entry.page.url },
    { title: 'API reference', url: entry.reference.url },
  ]
  return (
    <nav className="doc-tabs" aria-label="Pages about this">
      {tabs.map(({ title, url }) => (
        <Link
          key={url}
          className="doc-tab"
          href={url}
          aria-current={url === page.url ? 'page' : undefined}
        >
          {title}
        </Link>
      ))}
    </nav>
  )
}

type Neighbour = NonNullable<ReturnType<typeof around>['next']>

/** The links under a page, to those on each side of it. */
export function PageTurn({ page }: { page: Page }) {
  const { layer, previous, next } = around(page.name)
  const linkTo = ({ entry, layer: other }: Neighbour, rel: 'prev' | 'next') => {
    // “Overview” says nothing outside the sidebar.
    const isOverview = other?.page === entry.page
    return (
      <Link className="turn-link" href={entry.page.url} rel={rel}>
        <span className="turn-label">
          {rel === 'prev' ? 'Previous' : 'Next'}
          {other && other !== layer && !isOverview && ` in ${other.label}`}
        </span>
        {isOverview ? other.label : entry.label}
      </Link>
    )
  }
  return (
    <nav className="turn" aria-label="Previous and next page">
      {previous && linkTo(previous, 'prev')}
      {next && linkTo(next, 'next')}
    </nav>
  )
}
