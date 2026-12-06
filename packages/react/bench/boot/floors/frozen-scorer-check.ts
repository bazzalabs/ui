/**
 * The floors score with a frozen copy of the library's scorer
 * (`frozen-command-score.ts`). This checks the copy still gives every
 * fixture row the same score as the library's `commandScore`, for every
 * query the bench and the snapshot gate type: while it does, a floor and
 * its target do the same matching work. `bench:boot` runs it first and
 * stops if they differ. Run it alone with
 * `bun bench/boot/floors/frozen-scorer-check.ts`.
 */
import { commandScore } from '@bazza-ui/menu-core'
import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { build } from '../../fixtures/command-k-items.js'
import { commandKData, filterData, type Size } from '../../fixtures/data.js'
import { useFilterMenu } from '../../fixtures/filter-items.js'
import { searchTextOf } from '../../fixtures/menu-text.js'
import type { Entry } from '../../fixtures/ship-menu.js'
import { type ScaleNode, SHAPES, scalingTree } from '../scaling-data.js'
import { frozenCommandScore } from './frozen-command-score.js'

/** Every query the bench and the snapshot gate type, a key at a time. */
const TYPED = ['ere', 'zul', 'uni', 'lea', 'rel', 'fix', '#']
export const CHECKED_QUERIES: readonly string[] = [
  ...new Set(
    TYPED.flatMap((query) => [...query].map((_, at) => query.slice(0, at + 1))),
  ),
]

type Text = { readonly value: string; readonly keywords?: readonly string[] }

function textsOf(entries: readonly Entry[], into: Text[]) {
  for (const entry of entries) {
    const text = searchTextOf(entry)
    if (text !== undefined)
      into.push({ value: text.value, keywords: text.keywords })
    if ('items' in entry && entry.items !== undefined)
      textsOf(entry.items, into)
    if (entry.kind === 'checkbox' && entry.children !== undefined)
      textsOf(entry.children, into)
  }
}

/** The filter fixture's rows as it opens: its hook, opened while it renders. */
function filterEntries(size: Size): readonly Entry[] {
  const data = filterData(size)
  let items: readonly Entry[] = []
  function Opened() {
    const menu = useFilterMenu(data)
    if (!menu.open) menu.onOpenChange(true)
    items = menu.items
    return null
  }
  renderToString(React.createElement(Opened))
  return items
}

function scalingTexts(nodes: readonly ScaleNode[], into: Text[]) {
  for (const node of nodes) {
    into.push({ value: node.label })
    if (node.nodes !== undefined) scalingTexts(node.nodes, into)
  }
}

/** Throws, naming the first rows that differ, unless the two scorers agree on every row. */
export function checkFrozenScorer(sizes: readonly Size[]): {
  readonly rows: number
  readonly scores: number
} {
  const texts: Text[] = []
  for (const size of sizes) {
    textsOf(build(commandKData(size)), texts)
    const filter = filterEntries(size)
    if (filter.length === 0) throw new Error(`filter ${size} showed no rows`)
    textsOf(filter, texts)
  }
  for (const shape of SHAPES) scalingTexts(scalingTree(shape), texts)
  const seen = new Set<string>()
  const unique = texts.filter((text) => {
    const key = `${text.value}\u0000${(text.keywords ?? []).join('\u0000')}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const differ: string[] = []
  let scores = 0
  for (const { value, keywords } of unique) {
    for (const query of CHECKED_QUERIES) {
      const mutable = keywords === undefined ? undefined : [...keywords]
      const library = commandScore(value, query, mutable)
      const frozen = frozenCommandScore(value, query, mutable)
      scores++
      if (!Object.is(library, frozen) && differ.length < 5)
        differ.push(
          `"${value}" for "${query}": the library ${library}, the frozen copy ${frozen}`,
        )
    }
  }
  if (differ.length > 0)
    throw new Error(
      `The library's commandScore no longer gives the scores of the floors' frozen copy of it (canary c05ee27a), so the floors would do different matching work than their targets. First differences:\n  ${differ.join('\n  ')}`,
    )
  return { rows: unique.length, scores }
}

if (process.argv[1]?.endsWith('frozen-scorer-check.ts')) {
  const started = performance.now()
  const { rows, scores } = checkFrozenScorer(['1x', '10x', '100x'])
  console.log(
    `frozen scorer agrees with the library's: ${rows} distinct rows × ${CHECKED_QUERIES.length} queries (${scores} scores) in ${((performance.now() - started) / 1000).toFixed(1)} s`,
  )
}
