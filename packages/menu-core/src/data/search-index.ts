// ============================================================================
// Search Index
// ============================================================================

import {
  type PreparedText,
  prepareQuery,
  prepareText,
  scorePrepared,
} from '../text/command-score.js'
import { normalizeValue } from '../text/normalize.js'
import type { AnyMenuNode } from '../tree/menu-node.js'
import type { AnyNodeDef } from '../tree/node-def-map.js'
import { rowKeywords } from './score.js'
import type {
  FlattenedNode,
  PipelineDisplayTypes,
  PipelineMenuNode,
  ScoredNode,
} from './types.js'

/**
 * What the built-in filter keeps between a surface's searches: the rows its
 * last search flattened, each row's text prepared to match (formatted once,
 * not per key), and the rows that matched the last query. A query that
 * extends the last one can only match rows the last one did, so it scores
 * those alone. The index is the rows a search already flattened (it never
 * reads a branch the search didn't), and it's checked against each new
 * search's rows, so a graft, a resolved branch or new content (a def swapped
 * in place) starts it over.
 */
interface SearchIndex {
  rows: readonly FlattenedNode<PipelineDisplayTypes<AnyMenuNode>>[]
  /** Each row's def when it was indexed (reconciliation swaps defs in place). */
  defs: AnyNodeDef[]
  /** Each row's prepared text: `null` when its value is empty (no match). */
  texts: Array<PreparedText | null | undefined>
  /** The last query, formatted, and the rows that could match it. */
  query: string
  candidates: number[]
}

const indexes = /* @__PURE__ */ new WeakMap<object, SearchIndex>()

const sameStrings = (a: readonly string[], b: readonly string[]) =>
  a === b ||
  (a.length === b.length && a.every((value, index) => value === b[index]))

function sameRows(
  index: SearchIndex,
  rows: readonly FlattenedNode<PipelineDisplayTypes<AnyMenuNode>>[],
): boolean {
  if (index.rows.length !== rows.length) return false
  for (let at = 0; at < rows.length; at += 1) {
    const previous = index.rows[at]!
    const row = rows[at]!
    if (
      previous.node !== row.node ||
      index.defs[at] !== row.node.def ||
      !sameStrings(previous.inheritedKeywords, row.inheritedKeywords)
    ) {
      return false
    }
  }
  return true
}

/**
 * Forgets the index of the surface whose nodes are `nodes`: its list browses
 * again, or stopped searching them (the search cleared, or the list
 * unmounted with its popup).
 */
export function dropSearchIndex(nodes: readonly object[]): void {
  indexes.delete(nodes)
}

/** Whether the surface whose nodes are `nodes` keeps a search index. */
export function hasSearchIndex(nodes: readonly object[]): boolean {
  return indexes.has(nodes)
}

/**
 * `scoreNodes(rows, query)` with the built-in filter, through the index of
 * the surface whose nodes are `nodes`: the same rows, scores and order. Rows
 * flattened another way (shallow, then deep) are other rows, and start the
 * index over.
 */
export function scoreIndexed<N extends PipelineMenuNode<N>>(
  nodes: readonly N[],
  rows: FlattenedNode<PipelineDisplayTypes<N>>[],
  query: string,
): ScoredNode<PipelineDisplayTypes<N>>[] {
  const prepared = prepareQuery(query)
  const previous = indexes.get(nodes)
  const same =
    previous !== undefined &&
    sameRows(
      previous,
      rows as unknown as FlattenedNode<PipelineDisplayTypes<AnyMenuNode>>[],
    )
  const index: SearchIndex = same
    ? previous
    : {
        rows: rows as unknown as SearchIndex['rows'],
        defs: rows.map((row) => row.node.def),
        texts: new Array(rows.length),
        query: '',
        candidates: [],
      }
  // Without a query to narrow from, every row is a candidate.
  const narrows = same && prepared.lower.startsWith(index.query)
  const candidates: number[] = []
  const results: ScoredNode<PipelineDisplayTypes<N>>[] = []

  const score = (at: number) => {
    const row = rows[at]!
    const { def } = row.node
    let text = index.texts[at]
    if (text === undefined) {
      const value = normalizeValue(def.value)
      const keywords = rowKeywords(def.keywords, row.inheritedKeywords)
      text = value
        ? prepareText(keywords ? `${value} ${keywords.join(' ')}` : value)
        : null
      index.texts[at] = text
    }
    const fuzzyScore = text === null ? 0 : scorePrepared(text, prepared)
    if (fuzzyScore > 0 || def.forceScore !== undefined) candidates.push(at)
    const value = def.forceScore ?? fuzzyScore
    if (value > 0) {
      results.push({
        node: row.node,
        score: value,
        breadcrumbs: row.breadcrumbs,
        group: row.group,
        radioGroup: row.radioGroup,
        checkboxGroup: row.checkboxGroup,
      })
    }
  }

  if (narrows) for (const at of index.candidates) score(at)
  else for (let at = 0; at < rows.length; at += 1) score(at)

  index.query = prepared.lower
  index.candidates = candidates
  indexes.set(nodes, index)
  return results
}
