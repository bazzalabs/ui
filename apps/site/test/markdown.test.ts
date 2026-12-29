import { NextRequest } from 'next/server'
import { describe, expect, test } from 'vitest'
import { nav } from '../content/nav'
import { llmsFull, llmsIndex, pageMarkdown } from '../lib/markdown'
import { findPage, type Page, sidebar } from '../lib/source'
import { proxy } from '../proxy'

const page = (...slug: string[]): Page => {
  const found = findPage(slug)
  if (!found) throw new Error(`no page at /docs/${slug.join('/')}`)
  return found
}

describe('a page as markdown', () => {
  test('has its title, its summary and its text, without the frontmatter', async () => {
    const markdown = await pageMarkdown(page('getting-started'))
    expect(markdown).toMatch(
      /^# Getting Started\n\nSetup your project with shadcn\/ui\.\n\nBefore you install any/,
    )
    expect(markdown).not.toContain('summary:')
  })

  test('has plain headings', async () => {
    expect(await pageMarkdown(page('introduction'))).toContain(
      '\n## What is bazza/ui?\n',
    )
  })

  test("links to other pages' markdown, and leaves other links alone", async () => {
    const introduction = page('introduction')
    const linking = {
      ...introduction,
      content: {
        ...introduction.content,
        getText: async () =>
          '[Start](/docs/getting-started#first) [Gone](/docs/gone) [Out](https://example.com/docs/introduction)',
      },
    }
    expect(await pageMarkdown(linking)).toContain(
      '[Start](/docs/getting-started.md#first) [Gone](/docs/gone) [Out](https://example.com/docs/introduction)',
    )
  })
})

test("llms.txt links every page's markdown, in the sidebar's order", () => {
  const links = [...llmsIndex().matchAll(/^- \[.+?\]\((.+?)\): .+$/gm)].map(
    (match) => match[1],
  )
  expect(links).toEqual(
    nav.flatMap(({ pages }) => pages.map((page) => `/docs/${page}.md`)),
  )
})

test("no page's markdown has a component left in it", async () => {
  for (const { pages } of sidebar)
    for (const found of pages) {
      const prose = (await pageMarkdown(found)).replace(
        /```[\s\S]*?```|`[^`]*`/g,
        '',
      )
      expect(prose, found.url).not.toMatch(/<\/?[A-Z]/)
    }
})

test("llms-full.txt has every page, in the sidebar's order", async () => {
  const titles = [...(await llmsFull()).matchAll(/^# (.+)$/gm)].map(
    (match) => match[1],
  )
  expect(titles).toEqual(['Introduction', 'Getting Started'])
})

describe('a request', () => {
  const ask = (path: string, accept = 'text/html') => {
    const url = `https://ui.bazza.dev${path}`
    const response = proxy(new NextRequest(url, { headers: { accept } }))
    const rewritten = response.headers.get('x-middleware-rewrite')
    return {
      path: rewritten && new URL(rewritten).pathname,
      vary: response.headers.get('vary'),
    }
  }

  test("for a .md address, or an older .mdx one, gets that page's markdown", () => {
    expect(ask('/docs/introduction.md').path).toBe('/md/introduction')
    expect(ask('/docs/menus/select.mdx').path).toBe('/md/menus/select')
  })

  test("that prefers markdown gets it at the page's own address, cached apart from the page", () => {
    expect(ask('/docs/introduction', 'text/markdown')).toEqual({
      path: '/md/introduction',
      vary: 'Accept',
    })
  })

  test('from a browser gets the page', () => {
    expect(
      ask('/docs/introduction', 'text/html,application/xhtml+xml,*/*;q=0.8')
        .path,
    ).toBeNull()
  })
})
