// ============================================================================
// Sort Nodes
// ============================================================================

import type { AnyMenuNode } from '../tree/menu-node.js'
import type {
  PipelineDisplayRowNode,
  PipelineDisplayTypes,
  PipelineMenuNode,
  ScoredNode,
} from './types.js'

// Sort Nodes
// ============================================================================

/**
 * A row's `forceOrder` for sorting at `score`. A row whose score is below its
 * `forceOrderMinScore` sorts as if it had no `forceOrder` (0).
 */
export function getNodeForceOrder(
  def: { forceOrder?: number; forceOrderMinScore?: number },
  score: number,
): number {
  const { forceOrder = 0, forceOrderMinScore } = def
  if (forceOrderMinScore !== undefined && score < forceOrderMinScore) {
    return 0
  }
  return forceOrder
}

/** A display row's search score, which its sort and `forceOrder` both use. */
export function getDisplayRowScore<N extends PipelineMenuNode<N> = AnyMenuNode>(
  row: PipelineDisplayRowNode<N>,
): number {
  return row.context.search?.score ?? 0
}

/** `getNodeForceOrder` for a display row, at its search score. */
export function getDisplayRowForceOrder<
  N extends PipelineMenuNode<N> = AnyMenuNode,
>(row: PipelineDisplayRowNode<N>): number {
  return getNodeForceOrder(row.node.def, getDisplayRowScore(row))
}

/** `a` before `b` (-1), after (1) or neither: `±Infinity` order too. */
const ascending = (a: number, b: number): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * The one order of search results: forced order, then (when `kindRank`s are
 * given) items before branches, then score, highest first.
 */
function compareOrder(
  forceOrderA: number,
  kindRankA: number,
  scoreA: number,
  forceOrderB: number,
  kindRankB: number,
  scoreB: number,
): number {
  return (
    ascending(forceOrderA, forceOrderB) ||
    ascending(kindRankA, kindRankB) ||
    ascending(scoreB, scoreA)
  )
}

/** Scored rows by forced order, then (`byKind`) kind, then score. */
export function compareScoredNodesByForceOrderAndScore<
  N extends PipelineMenuNode<N> = AnyMenuNode,
>(
  a: ScoredNode<PipelineDisplayTypes<N>>,
  b: ScoredNode<PipelineDisplayTypes<N>>,
  /** Items before branches, between forced order and score. */
  byKind = false,
): number {
  return compareOrder(
    getNodeForceOrder(a.node.def, a.score),
    byKind ? getRowKindSortRank(a.node.kind) : 0,
    a.score,
    getNodeForceOrder(b.node.def, b.score),
    byKind ? getRowKindSortRank(b.node.kind) : 0,
    b.score,
  )
}

/** Items (0) sort before branches (1). */
export function getRowKindSortRank(
  kind:
    | 'item'
    | 'link-item'
    | 'radio-item'
    | 'checkbox-item'
    | 'tree-item'
    | 'submenu'
    | 'subpage',
): number {
  return kind === 'submenu' || kind === 'subpage' ? 1 : 0
}

/** What a Container sorts by among the rows it's merged with. */
export interface SortKey {
  forceOrder: number
  kindRank: number
  score: number
}

/** Containers (or any sort keys) in the order of search results. */
export function sortByForceOrderThenKindThenScore(
  a: SortKey,
  b: SortKey,
): number {
  return compareOrder(
    a.forceOrder,
    a.kindRank,
    a.score,
    b.forceOrder,
    b.kindRank,
    b.score,
  )
}

/** A Container against a display row, in the order of search results. */
export function compareKeyToRow<N extends PipelineMenuNode<N> = AnyMenuNode>(
  key: SortKey,
  row: PipelineDisplayRowNode<N>,
): number {
  return compareOrder(
    key.forceOrder,
    key.kindRank,
    key.score,
    getDisplayRowForceOrder(row),
    getRowKindSortRank(row.node.kind),
    getDisplayRowScore(row),
  )
}

/** The lowest forced order of a Container's rows (0 with none). */
export function getMinForceOrderFromDisplayRows<
  N extends PipelineMenuNode<N> = AnyMenuNode,
>(nodes: PipelineDisplayRowNode<N>[]): number {
  let minForceOrder = Number.POSITIVE_INFINITY
  for (const item of nodes) {
    const forceOrder = getDisplayRowForceOrder(item)
    if (forceOrder < minForceOrder) minForceOrder = forceOrder
  }
  return nodes.length === 0 ? 0 : minForceOrder
}

/** Deduplicates scored rows by Resolved ID. A row can reach the flat list twice when a loader result repeats a def already present under the same branch. */
export function deduplicateNodes<N extends PipelineMenuNode<N> = AnyMenuNode>(
  nodes: ScoredNode<PipelineDisplayTypes<N>>[],
): ScoredNode<PipelineDisplayTypes<N>>[] {
  const seen = new Set<string>()
  const result: ScoredNode<PipelineDisplayTypes<N>>[] = []

  for (const scoredNode of nodes) {
    if (!seen.has(scoredNode.node.id)) {
      seen.add(scoredNode.node.id)
      result.push(scoredNode)
    }
  }

  return result
}

// ============================================================================
