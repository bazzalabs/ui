import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CopyPage } from '@/components/copy'
import { LookSwitch } from '@/components/look-switch'
import { pageParts } from '@/components/page-parts'
import { TierSwitch } from '@/components/tier-switch'
import { Toc } from '@/components/toc'
import { Topbar } from '@/components/topbar'
import { Toaster } from '@/components/ui/sonner'
import { markdownUrl } from '@/lib/markdown'
import { shared } from '@/lib/metadata'
import {
  findPage,
  fullTitle,
  outlineOf,
  pageParams,
  placeOf,
} from '@/lib/source'

type Props = PageProps<'/docs/[...slug]'>

export const dynamicParams = false

export const generateStaticParams = pageParams

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).slug)
  if (!page) notFound()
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

export default async function DocsPage({ params }: Props) {
  const page = findPage((await params).slug)
  if (!page) notFound()
  const { tier, content } = page
  const { body: Body } = await content.load()
  const toc = await outlineOf(page)
  const { section, parent, previous, next } = placeOf(page)
  return (
    <>
      <Topbar
        trail={[section, parent?.content.title, content.title].filter(
          (step) => step !== undefined,
        )}
      >
        {content.kind && <LookSwitch />}
        <CopyPage url={markdownUrl(page)} />
      </Topbar>
      <div className="page-columns">
        <article>
          <h1 className="page-title">{content.title}</h1>
          <p className="page-summary">{content.summary}</p>
          <TierSwitch {...page} />
          <Body components={pageParts(content.kind, tier)} tier={tier} />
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
        </article>
        {toc.length > 0 && <Toc items={toc} />}
      </div>
      {/* Examples say what they did in a toast. */}
      <div className="preview">
        <Toaster />
      </div>
    </>
  )
}
