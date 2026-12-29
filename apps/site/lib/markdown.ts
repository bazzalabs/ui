import { renderToMarkdown } from 'fumadocs-core/server'
import type { MDXComponents } from 'mdx/types'
import { type ComponentType, createElement } from 'react'
import { pageParts } from '@/components/page-parts'
import { description, fillVariables } from './config'
import type { Tier } from './page-format'
import { findPage, fullTitle, type Page, sidebar } from './source'

export const markdownUrl = (page: Page) => `${page.url}.md`

/** Points a link to another page at its markdown, so an agent that follows it stays in markdown. */
const linkToMarkdown = (body: string) =>
  body.replace(
    /(\]\()\/docs\/([\w/-]+)((?:#[\w-]+)?\))/g,
    (link, before, address, after) => {
      const slug = address.split('/')
      const page =
        findPage(slug) ??
        // A link to a menu can leave the tier out.
        findPage(['components', ...slug]) ??
        findPage(['primitives', ...slug])
      return page ? `${before}${markdownUrl(page)}${after}` : link
    },
  )

interface MarkdownProps {
  readonly tier?: Tier
  readonly components: MDXComponents
}

/** The one place a page becomes markdown: `.md` addresses and `llms-full.txt` both use it. */
export async function pageMarkdown({ tier, content }: Page): Promise<string> {
  const { title, summary } = content
  // `getText` renders this too, but without our components.
  const { _markdown } = (await content.load())._exports
  const body = await renderToMarkdown(
    createElement(_markdown as ComponentType<MarkdownProps>, {
      tier,
      components: pageParts(content.kind, tier),
    }),
  )
  return `# ${title}\n\n${summary}\n\n${fillVariables(linkToMarkdown(body))}\n`
}

/** `llms.txt`: every page's name, markdown address and summary, in the sidebar's order. */
export function llmsIndex(): string {
  const groups = sidebar.map(
    ({ title, pages }) =>
      `## ${title}\n\n${pages
        .map(
          (page) =>
            `- [${fullTitle(page)}](${markdownUrl(page)}): ${page.content.summary}`,
        )
        .join('\n')}`,
  )
  return `# bazza/ui\n\n> ${description}\n\n${groups.join('\n\n')}\n`
}

/** `llms-full.txt`: every page in one file, in the sidebar's order. */
export async function llmsFull(): Promise<string> {
  const pages = sidebar.flatMap(({ pages }) => pages)
  return (await Promise.all(pages.map(pageMarkdown))).join('\n---\n\n')
}

export const markdownResponse = (body: string) =>
  new Response(body, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
