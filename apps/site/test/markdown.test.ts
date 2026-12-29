import { asMarkdown } from 'fumadocs-core/server'
import { NextRequest } from 'next/server'
import { describe, expect, test } from 'vitest'
import { nav } from '../content/nav'
import { siteUrl } from '../lib/config'
import { llmsFull, llmsIndex, pageMarkdown } from '../lib/markdown'
import { findPage, isWritten, type Page, sidebar } from '../lib/source'
import { proxy } from '../proxy'

const page = (...slug: string[]): Page => {
  const found = findPage(slug)
  if (!found) throw new Error(`no page at /docs/${slug.join('/')}`)
  return found
}

describe('a page as markdown', () => {
  test('has its title, its summary and its text, without the frontmatter', async () => {
    const markdown = await pageMarkdown(page('feedback'))
    expect(markdown).toMatch(
      /^# Feedback\n\nAsk a question, report a bug, or suggest something\.\n\nbazza\/ui gets better/,
    )
    expect(markdown).not.toContain('summary:')
  })

  test('has plain headings', async () => {
    expect(await pageMarkdown(page('introduction'))).toContain(
      '\n## Styled or unstyled\n',
    )
  })

  test("links to other pages' markdown, and leaves other links alone", async () => {
    const introduction = page('introduction')
    if (!isWritten(introduction)) throw new Error('It has no text of its own')
    const text =
      '[Start](/docs/installation#first) [Prop](/docs/reference/select#root.value) [Menu](/docs/select) [Gone](/docs/gone) [Out](https://example.com/docs/introduction)'
    const linking = {
      ...introduction,
      content: {
        ...introduction.content,
        load: async () => ({
          ...(await introduction.content.load()),
          _exports: { _markdown: () => asMarkdown() && text },
        }),
      },
    }
    expect(await pageMarkdown(linking)).toContain(
      '[Start](/docs/installation.md#first) [Prop](/docs/reference/select.md#root.value) [Menu](/docs/select.md) [Gone](/docs/gone) [Out](https://example.com/docs/introduction)',
    )
  })
})

test("a reference page's links go to markdown too", async () => {
  expect(await pageMarkdown(page('reference', 'select'))).toContain(
    '[Styling](/docs/styling.md)',
  )
})

test('install commands name this site', async () => {
  expect(await pageMarkdown(page('filters', 'quick-start'))).toContain(
    `npx shadcn@latest add ${siteUrl}/r/filters\n`,
  )
})

test("llms.txt links every page's markdown once, in the sidebar's order", () => {
  const links = [
    ...llmsIndex().matchAll(/^- \[.+?\]\(\/docs\/(.+?)\.md\): .+$/gm),
  ].map(([, address]) => address)
  expect(links).toEqual(nav.flatMap(({ pages }) => pages))
})

test("no page's markdown has a component left in it", async () => {
  for (const found of sidebar.flatMap(({ pages }) => pages)) {
    const prose = (await pageMarkdown(found)).replace(
      /^ *(`{3,}).*\n[\s\S]*?^ *\1$|`[^`]*`/gm,
      '',
    )
    expect(prose, found.url).not.toMatch(/<\/?[A-Z]|\{\{/)
  }
})

test("llms-full.txt has every page, in the sidebar's order", async () => {
  const full = await llmsFull()
  const pages = sidebar.flatMap(({ pages }) => pages)
  let from = 0
  for (const { content, url } of pages) {
    const start = `# ${content.title}\n\n${content.summary}\n\n`
    const at = full.indexOf(start, from)
    expect(at, url).toBeGreaterThanOrEqual(from)
    from = at + start.length
  }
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
