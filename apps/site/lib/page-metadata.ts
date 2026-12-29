import type { Metadata } from 'next'
import { markdownUrl } from './markdown'
import { shared } from './metadata'
import { fullTitle, type Page } from './source'

export function pageMetadata(page: Page): Metadata {
  const { title, summary, audience } = page.content
  return {
    title: fullTitle(page),
    description: summary,
    ...shared(title, summary),
    ...(audience === 'private' && { robots: { index: false, follow: false } }),
    alternates: {
      canonical: page.canonical,
      types: { 'text/markdown': markdownUrl(page) },
    },
  }
}
