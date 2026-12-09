import type { AnyMenuNode, MenuNode } from './menu-node.js'
import type { AnyNodeDef } from './node-def-map.js'
import { hasGetNodes, nodesOf } from './resolve.js'

// A branch's children resolve only when they're read (`MenuTreeResolver`).
// Walks that look for something below a node (an async branch, a subpage)
// read the defs first, and the children only where the defs, a `getNodes`
// call, or a graft say it may be there.
//
// A branch with `getNodes` authors nothing until the Menu Tree calls it for
// that node. Each node's read record says what it's known to hold: what the
// calls on it and under it revealed, and whether a graft reached under it.
// A node that was never read has none, so it holds nothing for a walk and a
// walk never reads it. A record is never cleared when its node's def is
// replaced: a branch that was read keeps counting what it held, so a walk
// that needs it reads the new def (once per def object), and the pages and
// loaders under it stay registered, as with plain `nodes`.

/** A def's children hold a branch with `asyncNodes`, at any depth. */
export const HOLDS_ASYNC = 1
/** A def's children hold a subpage, at any depth. */
export const HOLDS_SUBPAGE = 2
const HOLDS = HOLDS_ASYNC | HOLDS_SUBPAGE
/** A graft gave the node, or a node under it, children its def doesn't author. */
const GRAFTED = 4

interface ReadRecord {
  /** `HOLDS_*` bits `getNodes` calls on the node or under it revealed, and `GRAFTED`. */
  bits: number
  /** What the current def's `getNodes` gave the node; absent until it's called. */
  defs?: readonly AnyNodeDef[]
}

const heldByDef = /* @__PURE__ */ new WeakMap<AnyNodeDef, number>()
const records = /* @__PURE__ */ new WeakMap<object, ReadRecord>()

const recordOf = (node: object): ReadRecord => {
  let record = records.get(node)
  if (!record) {
    record = { bits: 0 }
    records.set(node, record)
  }
  return record
}

/** What `children`, at any depth, hold, as `HOLDS_*` bits. */
function heldIn(children: readonly AnyNodeDef[]): number {
  let held = 0
  for (const child of children) {
    if (child.kind === 'subpage') held |= HOLDS_SUBPAGE
    if ('asyncNodes' in child && child.asyncNodes) held |= HOLDS_ASYNC
    held |= heldUnder(child)
  }
  return held
}

/**
 * What `def`'s children hold at any depth, as `HOLDS_*` bits. Cached per def,
 * as the Menu Tree's reconciliation is: a def that's the same object has the
 * same children. A branch with `getNodes` authors none here (`nodesOf`).
 */
export function heldUnder(def: AnyNodeDef): number {
  const children = nodesOf(def)
  if (children.length === 0) return 0
  const cached = heldByDef.get(def)
  if (cached !== undefined) return cached
  const held = heldIn(children)
  heldByDef.set(def, held)
  return held
}

/** Adds `bits` to `node` and every node above it. */
function propagate(node: { parent: unknown } | null, bits: number): void {
  let current = node
  while (current) {
    const record = recordOf(current)
    if ((record.bits | bits) === record.bits) return
    record.bits |= bits
    current = current.parent as { parent: unknown } | null
  }
}

/** Whether `node` is a branch with `getNodes` that isn't read for its def. */
export function isUnread(node: { def: AnyNodeDef }): boolean {
  return hasGetNodes(node.def) && !records.get(node)?.defs
}

/**
 * Records `defs` as what `node`'s `getNodes` gave, and what they hold on it
 * and every node above it. Returns the `HOLDS_*` bits it adds to `node`:
 * what walks that skipped it before find now.
 */
export function markRead(
  node: { parent: unknown },
  defs: readonly AnyNodeDef[],
): number {
  const record = recordOf(node)
  record.defs = defs
  const held = heldIn(defs)
  const added = held & ~record.bits
  if (added !== 0) propagate(node, held)
  return added
}

/**
 * Marks `node` unread: its def was replaced by one with `getNodes`. A node
 * that was read (`authored`, what its old def authored: its `getNodes`
 * defs or `nodes`) keeps counting what it held, so a walk that needs it
 * reads the new def. What a graft reached under it is worked out from its
 * `children`, the loaded rows among them, so it's read only when they hold
 * something a walk looks for. A node that wasn't read stays so.
 */
export function markUnread(
  node: object,
  authored: readonly AnyNodeDef[] | null,
  children: readonly MenuNode<AnyNodeDef, AnyMenuNode>[],
): void {
  const record = records.get(node)
  if (authored === null) {
    if (record) delete record.defs
    return
  }
  const before = record?.bits ?? 0
  // A read `getNodes` branch's bits already hold what its defs hold; an old
  // plain def's are its own.
  let bits = (before & HOLDS) | (record?.defs ? 0 : heldIn(authored))
  if (before & GRAFTED) {
    const own = new Set(authored)
    for (const child of children) {
      if (!own.has(child.def)) bits |= heldIn([child.def])
      if (hasGraftUnder(child)) bits |= GRAFTED
    }
  }
  if (bits === 0 && !record) return
  const next = recordOf(node)
  next.bits = bits
  delete next.defs
}

/**
 * Records that `node` got children its def doesn't author (a graft), so it
 * and its ancestors may hold anything below them.
 */
export function markGrafted(node: { parent: unknown } | null): void {
  propagate(node, GRAFTED)
}

/** Whether a graft ever gave `node`, or a node under it, unauthored children. */
export function hasGraftUnder(node: object): boolean {
  return ((records.get(node)?.bits ?? 0) & GRAFTED) !== 0
}

/**
 * What `node`'s authored children hold at any depth, as `HOLDS_*` bits: its
 * def's, and what `getNodes` calls on it or under it revealed. A graft
 * doesn't count.
 */
export function heldBelow(node: { def: AnyNodeDef }): number {
  return heldUnder(node.def) | ((records.get(node)?.bits ?? 0) & HOLDS)
}

/**
 * Whether `node`'s children, at any depth, may hold what `bits` asks for:
 * false only when its authored children hold none of it and no graft
 * reached under it. A branch that was never read holds nothing.
 */
export function mayHold(node: { def: AnyNodeDef }, bits: number): boolean {
  const own = records.get(node)?.bits ?? 0
  // A graft first, as before, without reading the def's children.
  if (own & GRAFTED) return true
  return ((heldUnder(node.def) | own) & bits) !== 0
}

const NO_DEFS: readonly AnyNodeDef[] = []

/**
 * The defs `node`'s def authors as its children, without reading it: a
 * branch with `getNodes` the ones its call gave the node (`undefined` while
 * it's unread), any other def its `nodes`.
 */
export function authoredDefs(node: {
  def: AnyNodeDef
}): readonly AnyNodeDef[] | undefined {
  return hasGetNodes(node.def) ? records.get(node)?.defs : nodesOf(node.def)
}

/**
 * The defs `node`'s def authors as its children, reading an unread
 * `getNodes` branch first (calling `getNodes`) to know them.
 */
export function readAuthoredDefs(node: {
  def: AnyNodeDef
  children: unknown
}): readonly AnyNodeDef[] {
  if (isUnread(node)) void node.children
  return authoredDefs(node) ?? NO_DEFS
}

/**
 * The branch's resolved static children: the Menu Nodes whose def is one of
 * the branch's authored defs (`readAuthoredDefs`), in `children` order. Loader
 * results are grafted as children too but are never authored, so they are
 * excluded whether the graft appended to or replaced the static children.
 */
export function staticChildrenOf<
  N extends MenuNode<AnyNodeDef, N> = AnyMenuNode,
>(branch: N): N[] {
  const authored = readAuthoredDefs(branch)
  if (authored.length === 0) return []
  const { children } = branch
  // Nothing grafted: the children are the authored ones, in order.
  if (
    children.length === authored.length &&
    children.every((child, index) => child.def === authored[index])
  ) {
    return children.slice()
  }
  const authoredSet = new Set<AnyNodeDef>(authored)
  return children.filter((child) => authoredSet.has(child.def))
}
