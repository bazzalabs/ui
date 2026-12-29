import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LookSwitch } from '@/components/look-switch'
import { PageBar, PageTurn } from '@/components/page-frame'
import { pageParts } from '@/components/page-parts'
import { Toc } from '@/components/toc'
import { Toaster } from '@/components/ui/sonner'
import { pageMetadata } from '@/lib/page-metadata'
import { findPage, isWritten, pageParams } from '@/lib/source'

type Props = PageProps<'/docs/[...slug]'>

export const dynamicParams = false

/** The pages of the reference have a route of their own. */
export const generateStaticParams = () =>
  pageParams().filter(({ slug }) => slug[0] !== 'reference')

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).slug)
  if (!page) notFound()
  return pageMetadata(page)
}

export default async function DocsPage({ params }: Props) {
  const page = findPage((await params).slug)
  if (!page || !isWritten(page)) notFound()
  const { content } = page
  const { body: Body, toc } = await content.load()
  return (
    <>
      <PageBar page={page}>
        <LookSwitch />
      </PageBar>
      <div className="page-columns">
        <article>
          <h1 className="page-title">{content.title}</h1>
          <p className="page-summary">{content.summary}</p>
          <Body components={pageParts} />
          <PageTurn page={page} />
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
