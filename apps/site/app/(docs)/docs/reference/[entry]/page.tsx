import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { FollowMenu } from '@/components/menu-switch'
import { DocTabs, PageBar, PageTurn } from '@/components/page-frame'
import { ReferenceBody } from '@/components/reference-page'
import { menus } from '@/lib/menus'
import { pageMetadata } from '@/lib/page-metadata'
import { entries } from '@/lib/reference'
import { referencePage } from '@/lib/reference-data'
import { explained, findPage } from '@/lib/source'

type Props = PageProps<'/docs/reference/[entry]'>

export const dynamicParams = false

export const generateStaticParams = () =>
  entries.map(({ name }) => ({ entry: name }))

async function open({ params }: Props) {
  const { entry } = await params
  const page = findPage(['reference', entry])
  const reference = referencePage(entry)
  if (!page || !reference) notFound()
  return { page, reference }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return pageMetadata((await open(props)).page)
}

export default async function Reference(props: Props) {
  const { page, reference } = await open(props)
  const menu = menus.find((menu) => menu === reference.name)
  return (
    <>
      <PageBar page={page} />
      {menu && <FollowMenu menu={menu} />}
      <article className="page-columns reference-page">
        <header>
          <h1 className="page-title">{page.content.title}</h1>
          <p className="page-summary">{page.content.summary}</p>
          <DocTabs page={page} />
        </header>
        <ReferenceBody
          page={reference}
          explained={(anchor) => explained(reference.name, anchor)}
        />
        <PageTurn page={page} />
      </article>
    </>
  )
}
