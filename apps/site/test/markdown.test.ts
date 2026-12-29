import { asMarkdown } from 'fumadocs-core/server'
import { NextRequest } from 'next/server'
import { describe, expect, test } from 'vitest'
import { nav, unlisted } from '../content/nav'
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
      /^# Feedback\n\nHow to submit feature requests, bug reports, and general feedback\.\n\nWe are always looking/,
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

describe("a menu's page as markdown", () => {
  const inTier = (tier: string) => pageMarkdown(page(tier, 'suggestion-menu'))

  test('has only the parts for its tier', async () => {
    expect(await inTier('components')).toContain('\n### Slash commands\n')
    expect(await inTier('primitives')).not.toContain('\n### Slash commands\n')
  })

  test('has the source of its examples, in its tier', async () => {
    expect(await inTier('components')).toMatch(
      /```tsx[^`]*from '@\/components\/ui\/suggestion-menu'/,
    )
    expect(await inTier('primitives')).toMatch(
      /```tsx[^`]*from '@bazza-ui\/react\/suggestion-menu'/,
    )
  })

  test('has its props in a table', async () => {
    const markdown = await pageMarkdown(page('context-menu'))
    expect(markdown).toMatch(
      /\n\| Property \| Type \| Default \| Description \|\n\| --- \| --- \| --- \| --- \|\n\| `\w+\?` \| `.+` \|/,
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

test("llms.txt links every page's markdown at each of its addresses, in the sidebar's order", () => {
  const links = [
    ...llmsIndex().matchAll(/^- \[.+?\]\(\/docs\/(.+?)\.md\): .+$/gm),
  ]
    .map((match) => match[1] ?? '')
    .map((address) => address.replace(/^(?:components|primitives)\//, ''))
  expect([...new Set(links)]).toEqual(nav.flatMap(({ pages }) => pages))
  expect(links.filter((name) => name === 'command-menu')).toHaveLength(2)
})

test("no page's markdown has a component left in it", async () => {
  const pages = [
    ...sidebar.flatMap(({ pages }) => pages),
    ...unlisted.map((name) => page(...name.split('/'))),
  ]
  for (const found of pages) {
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
