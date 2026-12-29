import { createHash } from 'node:crypto'

/** Words a page must not use. Each matches as a whole word, in any case. */
export const salesWords = [
  'blazing fast',
  'blazingly',
  'comprehensive',
  'cutting-edge',
  'easily',
  'effortless',
  'effortlessly',
  'ergonomic',
  'leverage',
  'lightning-fast',
  'powerful',
  'robust',
  'seamless',
  'seamlessly',
  'simply',
  'supercharge',
  'utilize',
  'world-class',
] as const

/** Set phrases that say nothing. */
export const fillerPhrases = [
  'at its core',
  'dive in',
  'dive into',
  'in order to',
  "it's important to note",
  "it's worth noting",
  'not just',
  'not only',
  'note that',
  'please note',
  'under the hood',
] as const

/**
 * Another word for something `packages/react/CONTEXT.md` names, and the word to
 * use. Only words that are wrong in any sentence: "page" and "container" are
 * on its lists too, but have a meaning of their own.
 */
export const otherNames: Readonly<Record<string, string>> = {
  'active row': 'highlighted item',
  'active item': 'highlighted item',
  'focused row': 'highlighted item',
  'focused item': 'highlighted item',
  'headless component': 'primitive',
  'base component': 'primitive',
  'checkbox list': 'checkbox group',
  'checkbox set': 'checkbox group',
  'multi-select group': 'checkbox group',
  'range select': 'range selection',
  'shift-select': 'range selection',
  'paint select': 'drag selection',
  'swipe select': 'drag selection',
  'drag select': 'drag selection',
  'focus region': 'focus zone',
  'tab group': 'focus zone',
  'compositional API': 'composable API',
  'JSX API': 'composable API',
  'manual API': 'composable API',
  'node API': 'data-first API',
  'data API': 'data-first API',
  'declarative API': 'data-first API',
  'async source': 'loader',
  subcomponent: 'part',
  'nested menu': 'submenu',
  'child menu': 'submenu',
  flyout: 'submenu',
  'drill-down': 'subpage',
  'nested view': 'subpage',
  'surfaced row': 'deep result',
  'flattened row': 'deep result',
  'nested match': 'deep result',
  'locked branch': 'disabled branch',
  'inert branch': 'disabled branch',
  'floating panel': 'popup',
  'embedded menu': 'inline menu',
  'static menu': 'inline menu',
  'always-open menu': 'inline menu',
  'mention menu': 'suggestion menu',
  'slash menu': 'suggestion menu',
  'external input': 'host input',
  'pre-styled component': 'styled component',
  'ui component': 'styled component',
  'template gallery': 'registry',
  demo: 'example',
}

/** What must never reach a public page. Matched as written, anywhere in the file, code included. */
export const privateNames: readonly RegExp[] = [
  // The repository itself is public.
  /(?<!github\.com\/)\bkianbazza\b/i,
  /\bKian\b/,
  /\b(?:BSE|UI)-\d+\b/,
  /linear\.app\/bazza/,
  /\.ts\.net\b/,
]

/** A private word as this list has it, since this file is public too. */
export const hashOf = (word: string) =>
  createHash('sha256').update(word.toLowerCase()).digest('hex').slice(0, 16)

/** Private apps and machines. To add one, take the `hashOf` its name. */
export const privateWords: ReadonlySet<string> = new Set([
  '840361b87a36e45f',
  'e782fa2afafb9e23',
  'c20d5bedc9c46f48',
  '1bf417bd87162d5d',
])
