import type { AnyNodeDef } from './node-def-map.js'
import { childDefsOf } from './resolve.js'

// A branch's children resolve only when they're read (`MenuTreeResolver`).
// Walks that look for something below a node (an async branch, a subpage)
// read the defs first, and the children only where the defs, or a graft,
// say it may be there.

/** A def's children hold a branch with `asyncNodes`, at any depth. */
export const HOLDS_ASYNC = 1
/** A def's children hold a subpage, at any depth. */
export const HOLDS_SUBPAGE = 2

const heldByDef = /* @__PURE__ */ new WeakMap<AnyNodeDef, number>()
const graftedUnder = /* @__PURE__ */ new WeakSet<object>()

/**
 * What `def`'s children hold at any depth, as `HOLDS_*` bits. Cached per def,
 * as the Menu Tree's reconciliation is: a def that's the same object has the
 * same children.
 */
export function heldUnder(def: AnyNodeDef): number {
  const children = childDefsOf(def)
  if (children.length === 0) return 0
  const cached = heldByDef.get(def)
  if (cached !== undefined) return cached
  let held = 0
  for (const child of children) {
    if (child.kind === 'subpage') held |= HOLDS_SUBPAGE
    if ('asyncNodes' in child && child.asyncNodes) held |= HOLDS_ASYNC
    held |= heldUnder(child)
  }
  heldByDef.set(def, held)
  return held
}

/**
 * Records that `node` got children its def doesn't author (a graft), so it
 * and its ancestors may hold anything below them.
 */
export function markGrafted(node: { parent: unknown } | null): void {
  let current = node
  while (current && !graftedUnder.has(current)) {
    graftedUnder.add(current)
    current = current.parent as { parent: unknown } | null
  }
}

/** Whether a graft ever gave `node`, or a node under it, unauthored children. */
export function hasGraftUnder(node: object): boolean {
  return graftedUnder.has(node)
}

/**
 * Whether `node`'s children, at any depth, may hold what `bits` asks for:
 * false only when its def's children hold none of it and no graft reached
 * under it.
 */
export function mayHold(node: { def: AnyNodeDef }, bits: number): boolean {
  return graftedUnder.has(node) || (heldUnder(node.def) & bits) !== 0
}
