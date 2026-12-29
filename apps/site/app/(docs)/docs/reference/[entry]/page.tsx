import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageBar, PageTurn } from '@/components/page-frame'
import { ReferenceBody } from '@/components/reference-page'
import { pageMetadata } from '@/lib/page-metadata'
import { entries } from '@/lib/reference'
import { referencePage } from '@/lib/reference-data'
import { explained, findPage } from '@/lib/source'

type Props = PageProps<'/docs/reference/[entry]'>

export const dynamicParams = false

export const generateStaticParams = () =>
  entries.map(({ name }) => ({ entry: name }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage(['reference', (await params).entry])
  if (!page) notFound()
  return pageMetadata(page)
}

export default async function Reference({ params }: Props) {
  const { entry } = await params
  const page = findPage(['reference', entry])
  const reference = referencePage(entry)
  if (!page || !reference) notFound()
  return (
    <>
      <PageBar page={page} />
      <article className="page-columns reference-page">
        <header>
          <h1 className="page-title">{page.content.title}</h1>
          <p className="page-summary">{page.content.summary}</p>
        </header>
        <ReferenceBody
          page={reference}
          explained={(anchor) => explained(entry, anchor)}
        />
        <PageTurn page={page} />
      </article>
    </>
  )
}
