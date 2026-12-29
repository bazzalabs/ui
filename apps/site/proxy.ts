import { isMarkdownPreferred } from 'fumadocs-core/negotiation'
import { type NextRequest, NextResponse } from 'next/server'

/**
 * Serves a page's markdown at `/docs/<page>.md` (`.mdx` is its older address),
 * and at the page's own address when the request prefers markdown.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const named = /\.mdx?$/.test(pathname)
  if (!named && !isMarkdownPreferred(request)) return NextResponse.next()
  const page = pathname.replace(/^\/docs/, '').replace(/\.mdx?$/, '')
  return NextResponse.rewrite(new URL(`/md${page}`, request.url), {
    headers: named ? {} : { Vary: 'Accept' },
  })
}

export const config = { matcher: '/docs/:path+' }
