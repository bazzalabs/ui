import type { Metadata } from 'next'
import { markdownUrl } from './markdown'
import { shared } from './metadata'
import { fullTitle, type Page } from './source'

export function pageMetadata(page: Page): Metadata {
  const { title, summary } = page.content
  return {
    // The docs' own first page has the name of the site.
    title:
      title === 'bazza/ui' ? { absolute: 'bazza/ui docs' } : fullTitle(page),
    description: summary,
    ...shared(title, summary),
    ...(page.content.audience === 'private' && {
      robots: { index: false, follow: false },
    }),
    alternates: {
      canonical: page.url,
      types: { 'text/markdown': markdownUrl(page) },
    },
  }
}
