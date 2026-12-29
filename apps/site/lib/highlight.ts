import { createHighlights } from 'fumadocs-core/highlight/highlights'
import type { Element } from 'hast'

const highlights = createHighlights()

/** Code as the site shows it: an element whose children are the highlighted lines. */
export async function highlighted(
  code: string,
  lang: string,
): Promise<Element> {
  await highlights.loadLanguage(lang)
  const [pre] = highlights.codeToHast(code, { lang }).children
  const element = pre?.type === 'element' ? pre.children[0] : undefined
  if (element?.type !== 'element')
    throw new Error("The highlighter didn't give a block of code")
  return element
}
