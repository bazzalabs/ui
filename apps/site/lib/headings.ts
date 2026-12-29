import { isValidElement, type ReactNode } from 'react'
import { contentOf } from './content'
import { headingsIn, tellGuide } from './guides'
import type { Menu } from './menus'
import { sectionId } from './reference'
import { referencePage } from './reference-data'
import { allPages, type Page } from './source'

/** Below this many, you see the whole page without a list of them. */
const FEWEST = 3

/** The text of a heading, which the outline has as an element. */
function textIn(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(textIn).join('')
  if (isValidElement<{ children?: ReactNode }>(node))
    return textIn(node.props.children)
  return typeof node === 'string' || typeof node === 'number' ? `${node}` : ''
}

async function headingsOn(page: Page, menu?: Menu) {
  if (page.content.kind === 'reference')
    return (
      referencePage(page.name.replace('reference/', ''))?.sections ?? []
    ).map((section) => ({
      title: section.name,
      url: `#${sectionId(section)}`,
    }))
  const guide = tellGuide(page.name, menu)
  if (guide) return headingsIn(guide)
  const { toc } = await contentOf(page)
  return toc
    .filter(({ depth }) => depth === 2)
    .map(({ title, url }) => ({ title: textIn(title), url }))
}

/** The main headings of each page that has a few, by the page's name. */
export async function headingsFor(menu?: Menu) {
  const pages = await Promise.all(
    allPages.map(
      async (page) => [page.name, await headingsOn(page, menu)] as const,
    ),
  )
  return new Map(pages.filter(([, headings]) => headings.length >= FEWEST))
}
