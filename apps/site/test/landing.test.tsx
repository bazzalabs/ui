import { prerender } from 'react-dom/static'
import { expect, test, vi } from 'vitest'
import { docs } from '@/components/landing/links'
import { LandingPage } from '@/components/landing/page'
import { findPage } from '../lib/source'

vi.mock('../components/landing/landing.css', () => ({}))

test('every docs link on the landing page is in `docs`', async () => {
  const { prelude } = await prerender(<LandingPage />)
  const html = await new Response(prelude).text()
  const links = html.matchAll(/href="(\/docs[^"]*)"/g)
  expect(new Set(Array.from(links, ([, href]) => href))).toEqual(
    new Set(Object.values(docs)),
  )
})

// Tests see private pages, which production hides until their menus are out.
test.each(Object.values(docs))('%s is a page, public or not yet', (address) => {
  expect(findPage(address.split('/').slice(2))).toBeDefined()
})
