import { renderToMarkdown } from 'fumadocs-core/server'
import type { MDXComponents } from 'mdx/types'
import { type ComponentType, createElement } from 'react'
import { pageParts } from '@/components/page-parts'
import { description, fillVariables } from './config'
import { compile } from './content'
import { tellGuide } from './guides'
import type { Menu } from './menus'
import { referencePage } from './reference-data'
import { referenceMarkdown } from './reference-markdown'
import { withoutPlaces } from './retell'
import {
  allPages,
  findPage,
  fullTitle,
  inOrder,
  isWritten,
  type Page,
} from './source'

export const markdownUrl = ({ url }: Pick<Page, 'url'>) => `${url}.md`

/** Points a link to another page at its markdown, so an agent that follows it stays in markdown. */
const linkToMarkdown = (body: string) =>
  body.replace(
    /(\]\()\/docs\/([\w/-]+)((?:\?[\w=-]+)?(?:#[\w.-]+)?\))/g,
    (link, before, address, after) => {
      const page = findPage(address.split('/'))
      return page ? `${before}${markdownUrl(page)}${after}` : link
    },
  )

/** The one place a page becomes markdown: `.md` addresses and `llms-full.txt` both use it. A guide can be told for one menu. */
export async function pageMarkdown(page: Page, menu?: Menu): Promise<string> {
  const guide = menu && tellGuide(page.name, menu)
  const { title } = page.content
  const summary = guide?.summary ?? page.content.summary
  const body = linkToMarkdown(
    guide
      ? await rendered(
          (await compile(withoutPlaces(guide.text).text, page.content.kind))
            .markdown,
        )
      : await bodyOf(page),
  )
  return `# ${title}\n\n${summary}\n\n${body}\n`
}

async function bodyOf(page: Page): Promise<string> {
  if (!isWritten(page)) {
    const reference = referencePage(page.name.replace('reference/', ''))
    return reference ? referenceMarkdown(reference) : ''
  }
  // `getText` renders this too, but without our components.
  const { _markdown } = (await page.content.load())._exports
  return rendered(_markdown as Markdown)
}

type Markdown = ComponentType<{ components: MDXComponents }>

const rendered = async (markdown: Markdown) =>
  fillVariables(
    await renderToMarkdown(createElement(markdown, { components: pageParts })),
  )

/** `llms.txt`: every page's name, markdown address and summary, in the sidebar's order. */
export function llmsIndex(): string {
  const groups = new Map<string, Page[]>()
  for (const { layer, group, entry } of inOrder) {
    const title = [layer?.label, group].filter(Boolean).join(' / ')
    const { page, reference } = entry
    groups.set(title, [
      ...(groups.get(title) ?? []),
      ...(reference ? [page, reference] : [page]),
    ])
  }
  const lists = [...groups].map(
    ([title, pages]) =>
      `## ${title}\n\n${pages
        .map(
          (page) =>
            `- [${fullTitle(page)}](${markdownUrl(page)}): ${page.content.summary}`,
        )
        .join('\n')}`,
  )
  return `# bazza/ui\n\n> ${description}\n\n${lists.join('\n\n')}\n`
}

/** `llms-full.txt`: every page in one file, in the sidebar's order. */
export async function llmsFull(): Promise<string> {
  return (await Promise.all(allPages.map((page) => pageMarkdown(page)))).join(
    '\n---\n\n',
  )
}

export const markdownResponse = (body: string) =>
  new Response(body, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
