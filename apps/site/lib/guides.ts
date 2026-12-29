import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inSidebar, urlFor } from './chosen-menu'
import { type Menu, menuNames } from './menus'
import { bodyOf, content } from './page-text'
import { readMenuEdits, retell, sectionsOf } from './retell'

/** A guide that all menus share, as it's told for one of them. */
export interface Told {
  /** The menu it's about, which isn't the one that was asked for when that has nothing of this. */
  readonly menu: Menu
  /** The menus it can be told for. */
  readonly offered: readonly Menu[]
  /** What it's for, where that differs from the page's own. */
  readonly summary?: string
  readonly text: string
}

const known = new Map<string, Told & { readonly from: string }>()

/** The guide of that name for a menu, or none when a page isn't told for each. */
export function tellGuide(
  name: string,
  chosen: Menu = 'dropdown-menu',
): Told | undefined {
  const file = join(content, `${name}.edits`)
  if (!name.startsWith('menus/') || !existsSync(file)) return
  const source = bodyOf(`docs/${name}.mdx`)
  const changes = readFileSync(file, 'utf8')
  const key = `${name} ${chosen}`
  const from = source + changes
  const before = known.get(key)
  // Either file can change while the docs are being written.
  if (before?.from === from) return before

  const edits = readMenuEdits(changes)
  const offered = inSidebar.filter((menu) => !edits.absent.has(menu))
  const menu = offered.includes(chosen) ? chosen : offered[0]
  if (!menu) throw new Error(`${name} is for no menu`)
  const text = retell(source, {
    menu,
    edits,
    urlFor: (menu, anchor) => urlFor(`/docs/${name}`, menu, anchor),
    hasExample: (menu, example) =>
      existsSync(
        join(
          /* turbopackIgnore: true */ process.cwd(),
          'registry/examples/styled',
          menu,
          example,
          'index.tsx',
        ),
      ),
  })
  const { noun, instead } = edits.absent.get(chosen) ?? {}
  const note = noun
    ? `> **${menuNames[chosen]} has no ${noun}**, so this page is about ${menuNames[menu]}. ${instead ?? ''}\n\n`
    : ''
  const told = {
    from,
    menu,
    offered,
    summary: edits.summaries.get(menu),
    text: note + text,
  }
  known.set(key, told)
  return told
}

/** The main headings of a guide, without compiling it. */
export const headingsIn = ({ text }: Told) =>
  sectionsOf(text).flatMap(({ anchor, heading }) =>
    anchor && heading
      ? [{ title: heading.replaceAll('`', ''), url: `#${anchor}` }]
      : [],
  )
