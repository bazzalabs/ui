import { notFound } from 'next/navigation'
import { markdownResponse, pageMarkdown } from '@/lib/markdown'
import { findPage, pageParams } from '@/lib/source'

export const dynamic = 'force-static'
export const dynamicParams = false

export const generateStaticParams = pageParams

export async function GET(
  _request: Request,
  { params }: RouteContext<'/md/[...slug]'>,
) {
  const page = findPage((await params).slug)
  if (!page) notFound()
  return markdownResponse(await pageMarkdown(page))
}
