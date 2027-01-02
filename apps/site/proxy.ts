import { isMarkdownPreferred } from 'fumadocs-core/negotiation'
import { type NextRequest, NextResponse } from 'next/server'
import { asMenu, MENU, MENU_COOKIE, REMEMBERED } from './lib/chosen-menu'

/**
 * Serves a page's markdown at `/docs/<page>.md` (`.mdx` is its older address),
 * and at the page's own address when the request prefers markdown.
 */
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl
  const named = /\.mdx?$/.test(pathname)
  const isPage = pathname.startsWith('/docs/')
  if (!named && !(isPage && isMarkdownPreferred(request)))
    return withMenu(request)
  const page = pathname.replace(/^\/docs/, '').replace(/\.mdx?$/, '')
  const menu = asMenu(searchParams.get(MENU))
  const told = menu && page.startsWith('/menus/') ? `/for/${menu}` : ''
  return NextResponse.rewrite(new URL(`/md${page}${told}`, request.url), {
    headers: named ? {} : { Vary: 'Accept' },
  })
}

/** Keeps the menu the address asks for, for this page and the ones after it. */
function withMenu(request: NextRequest) {
  const menu = asMenu(request.nextUrl.searchParams.get(MENU))
  if (menu) request.cookies.set(MENU_COOKIE, menu)
  const response = NextResponse.next({ request })
  if (menu) response.cookies.set(MENU_COOKIE, menu, { maxAge: REMEMBERED })
  return response
}

export const config = { matcher: ['/docs/:path+', '/changelog/:path+'] }
