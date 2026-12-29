import { notFound } from 'next/navigation'
import { asMenu, inSidebar } from '@/lib/chosen-menu'
import { tellGuide } from '@/lib/guides'
import { markdownResponse, pageMarkdown } from '@/lib/markdown'
import { allPages, findPage, pageParams } from '@/lib/source'

export const dynamic = 'force-static'
export const dynamicParams = false

/** Every page, and each guide of the menus for one of them: `/md/menus/search/for/select`. */
export const generateStaticParams = () => [
  ...pageParams(),
  ...allPages
    .filter(({ name }) => tellGuide(name))
    .flatMap(({ name }) =>
      inSidebar.map((menu) => ({ slug: [...name.split('/'), 'for', menu] })),
    ),
]

export async function GET(
  _request: Request,
  { params }: RouteContext<'/md/[...slug]'>,
) {
  const { slug } = await params
  const menu = slug.at(-2) === 'for' ? asMenu(slug.at(-1)) : undefined
  const page = findPage(menu ? slug.slice(0, -2) : slug)
  if (!page) notFound()
  return markdownResponse(await pageMarkdown(page, menu))
}
