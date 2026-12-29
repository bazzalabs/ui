import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CopyPage } from '@/components/copy'
import { prose } from '@/components/prose'
import { ThemeSwitch } from '@/components/theme-switch'
import { Toc } from '@/components/toc'
import { markdownUrl } from '@/lib/markdown'
import { findPage, pageParams, placeOf } from '@/lib/source'

type Props = PageProps<'/docs/[...slug]'>

export const dynamicParams = false

export const generateStaticParams = pageParams

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).slug)
  if (!page) notFound()
  return {
    title: page.content.title,
    description: page.content.summary,
    alternates: {
      canonical: page.url,
      types: { 'text/markdown': markdownUrl(page) },
    },
  }
}

export default async function DocsPage({ params }: Props) {
  const page = findPage((await params).slug)
  if (!page) notFound()
  const { body: Body, toc } = await page.content.load()
  const { section, previous, next } = placeOf(page)
  return (
    <>
      <header className="topbar">
        <p className="breadcrumb">
          <span>{section}</span>
          <span aria-hidden="true">/</span>
          <span>{page.content.title}</span>
        </p>
        <div className="bar-actions">
          <CopyPage url={markdownUrl(page)} />
          <ThemeSwitch />
        </div>
      </header>
      <div className="page-columns">
        <article>
          <h1 className="page-title">{page.content.title}</h1>
          <p className="page-summary">{page.content.summary}</p>
          <Body components={prose} />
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
    </>
  )
}
