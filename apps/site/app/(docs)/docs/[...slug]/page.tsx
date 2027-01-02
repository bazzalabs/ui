import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LookSwitch } from '@/components/look-switch'
import { FollowMenu, MenuSwitch } from '@/components/menu-switch'
import { DocTabs, PageBar, PageTurn } from '@/components/page-frame'
import { pageParts } from '@/components/page-parts'
import { OnThisPage } from '@/components/toc'
import { Toaster } from '@/components/ui/sonner'
import { chosenMenu } from '@/lib/asked-menu'
import { contentOf } from '@/lib/content'
import { tellGuide } from '@/lib/guides'
import { menus } from '@/lib/menus'
import { pageMetadata } from '@/lib/page-metadata'
import { allPages, findPage, isWritten } from '@/lib/source'

type Props = PageProps<'/docs/[...slug]'>

export const dynamicParams = false

/** The pages of the reference have a route of their own. */
export const generateStaticParams = () =>
  allPages.filter(isWritten).map(({ name }) => ({ slug: name.split('/') }))

async function open({ params }: Props) {
  return findPage((await params).slug) ?? notFound()
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return pageMetadata(await open(props))
}

export default async function DocsPage(props: Props) {
  const page = await open(props)
  const chosen = await chosenMenu()
  const { body: Body, toc } = await contentOf(page, chosen)
  const guide = tellGuide(page.name, chosen)
  const own = menus.find((menu) => menu === page.name)
  return (
    <>
      <PageBar page={page} menu={guide && chosen}>
        {guide && (
          <MenuSwitch
            shown={guide.menu}
            offered={guide.offered}
            chosen={chosen}
          />
        )}
        <LookSwitch />
      </PageBar>
      {own && <FollowMenu menu={own} />}
      <OnThisPage items={toc} />
      <div className="page-columns">
        <article>
          <h1 className="page-title">{page.content.title}</h1>
          <p className="page-summary">
            {guide?.summary ?? page.content.summary}
          </p>
          <DocTabs page={page} />
          <Body components={pageParts} />
          <PageTurn page={page} />
        </article>
      </div>
      {/* Examples say what they did in a toast. */}
      <div className="preview">
        <Toaster />
      </div>
    </>
  )
}
