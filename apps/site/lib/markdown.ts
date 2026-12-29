import { description } from './config'
import { findPage, type Page, sidebar } from './source'

export const markdownUrl = (page: Page) => `${page.url}.md`

/** Points a link to another page at its markdown, so an agent that follows it stays in markdown. */
const linkToMarkdown = (body: string) =>
  body.replace(
    /(\]\()\/docs\/([\w/-]+)((?:#[\w-]+)?\))/g,
    (link, before, address, after) => {
      const page = findPage(address.split('/'))
      return page ? `${before}${markdownUrl(page)}${after}` : link
    },
  )

/** The one place a page becomes markdown: `.md` addresses and `llms-full.txt` both use it. */
export async function pageMarkdown(page: Page): Promise<string> {
  const { title, summary } = page.content
  const body = (await page.content.getText('processed')).trim()
  return `# ${title}\n\n${summary}\n\n${linkToMarkdown(body)}\n`
}

/** `llms.txt`: every page's name, markdown address and summary, in the sidebar's order. */
export function llmsIndex(): string {
  const groups = sidebar.map(
    ({ title, pages }) =>
      `## ${title}\n\n${pages
        .map(
          (page) =>
            `- [${page.content.title}](${markdownUrl(page)}): ${page.content.summary}`,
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
