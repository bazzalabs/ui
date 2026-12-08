import type {
  AnyMenuNode,
  GetResolvedIdFn,
  MenuIdScope,
  MenuNode,
  UnresolvedMenuNode,
} from './menu-node.js'
import type { AnyNodeDef } from './node-def-map.js'
import {
  contributesDefinitionPath,
  defaultGetResolvedId,
  definitionKeyForDef,
  getNodesOf,
  hasGetNodes,
  nodesOf,
  surfaceResolvedId,
} from './resolve.js'
import { createTreeValidation } from './resolver-validation.js'
import {
  authoredDefs,
  hasGraftUnder,
  isUnread,
  markGrafted,
  markRead,
  markUnread,
  readAuthoredDefs,
} from './subtree.js'

/**
 * Owns the single resolved node tree for one menu root. Content may be
 * re-supplied at any time (`setContent`) and late defs may be grafted under
 * an already-resolved parent (`graft`); both reconcile by id with a
 * reference fast path, so node instances are stable and repeat calls with
 * identical arguments are no-ops.
 *
 * With the default Resolved IDs and `idScope: 'surface'`, a branch's
 * (submenu's or subpage's) children resolve when `children` is first read
 * after its defs change, so a menu pays for the branches it shows, and
 * `getNodeById` follows the id's Definition Path. A custom `getResolvedId`,
 * or `idScope: 'menu'`, resolves the whole tree eagerly: their ids don't
 * say which branch holds a node.
 *
 * A submenu's or subpage's `getNodes` is called when its branch resolves (in
 * an eager tree, when its node is made), at most once per def for the tree;
 * every other reader of the branch's defs takes what it gave
 * (`authoredDefs`). Until then that node holds nothing for walks that look
 * for subpages or async branches (`mayHold`), and a loader's rows for it
 * wait (`deferGraft`). A branch that was read and gets a new def keeps
 * counting what it held, so a walk that needs it calls the new def's.
 */
export interface MenuTreeResolver<
  N extends MenuNode<AnyNodeDef, N> = AnyMenuNode,
> {
  /** The Resolved ID seam this resolver was created with. */
  readonly getResolvedId: GetResolvedIdFn<N>
  /** Definition Key uniqueness policy, captured when this resolver is created. */
  readonly idScope: MenuIdScope
  /** Current root nodes, in def order. */
  readonly rootNodes: readonly N[]
  /** Re-supply the root def list and reconcile the whole tree. */
  setContent(defs: readonly N['def'][]): void
  /**
   * Resolve `defs` under `parent` (the graft point) and reconcile them
   * against `parent.children`. `defs` is the parent's full child list
   * from the graft source's perspective (static + late defs).
   */
  graft(parent: N, defs: readonly N['def'][]): void
  /** Node whose current `def` is reference-equal to `def`, if any. */
  getNodeForDef<D extends N['def']>(
    def: D,
  ): (N & { def: D; kind: D['kind'] }) | undefined
  /** First registration wins; best-effort when ids collide. */
  getNodeById(id: string): N | undefined
  /**
   * `def`'s child defs as this tree reads them: a `getNodes` branch's from
   * its call (`undefined` before it's called), any other def's `nodes`.
   */
  readChildDefs(def: N['def']): readonly N['def'][] | undefined
  /**
   * Rows a loader brought for `parent`, a branch whose `getNodes` hasn't
   * been called (`isUnread`), or `null` for none: they're grafted after its
   * own defs when it's read, and don't read it now.
   */
  deferGraft(parent: N, rows: readonly N['def'][] | null): void
  /**
   * How many `getNodes` calls have revealed a subpage or an async branch
   * that walks skipped while their branch was unread.
   */
  readonly reveals: number
  /**
   * Calls `listener` in a microtask after `reveals` changes, wherever the
   * call came from (a render, a handler, a lookup). Returns its removal.
   */
  subscribeReveals(listener: () => void): () => void
}

export interface MenuTreeResolverOptions<
  N extends MenuNode<AnyNodeDef, N> = AnyMenuNode,
> {
  /** Resolved-ID seam; defaults to `defaultGetResolvedId`. */
  getResolvedId?: GetResolvedIdFn<N>
  /** Definition Key uniqueness scope; captured when this resolver is created. */
  idScope?: MenuIdScope
}

/**
 * A lazily resolved branch's children: `pending` until they're read, or,
 * for a `getNodes` branch, until it's read (`isUnread`).
 */
interface BranchState<N extends MenuNode<AnyNodeDef, N>> {
  /** The children as last resolved (stale while `pending` is set). */
  children: N[]
  /** Defs to reconcile `children` against when they're next read. */
  pending: readonly N['def'][] | null
}

interface DefIndex<N extends MenuNode<AnyNodeDef, N>> {
  nodes: Map<N['def'], N>
  pending: Map<N['def'], N>
}

const NO_PATH: readonly string[] = []
const NO_DEFS: readonly never[] = []

function prospectiveIdentity<N extends MenuNode<AnyNodeDef, N>>(
  def: N['def'],
  parent: N | null,
  basePath: readonly string[],
  index: number,
  getResolvedId: GetResolvedIdFn<N>,
): { definitionKey: string; definitionPath: string[]; id: string } {
  const definitionKey = definitionKeyForDef(def)
  const definitionPath = [...basePath, definitionKey]
  const probe = {
    def,
    kind: def.kind,
    definitionKey,
    definitionPath,
    parent,
    children: [],
    depth: parent ? parent.depth + 1 : 0,
    index,
  } as unknown as UnresolvedMenuNode<N>
  return { definitionKey, definitionPath, id: getResolvedId(probe) }
}

/** `null` is a lazy id's path, the same as the matched node's. */
const samePath = (left: readonly string[], right: readonly string[] | null) =>
  right === null ||
  (left.length === right.length &&
    left.every((part, index) => part === right[index]))

const sameMembers = (
  defs: readonly unknown[],
  authored: readonly unknown[],
) => {
  if (defs === authored) return true
  const set = new Set(authored)
  return defs.every((def) => set.has(def))
}

export function createMenuTreeResolver<
  N extends MenuNode<AnyNodeDef, N> = AnyMenuNode,
>(options: MenuTreeResolverOptions<N> = {}): MenuTreeResolver<N> {
  const idScope = options.idScope ?? 'surface'
  const getResolvedId: GetResolvedIdFn<N> =
    options.getResolvedId ?? ((node) => defaultGetResolvedId(node, idScope))
  // Default surface-scoped ids are the encoded Definition Path, worked out
  // from the branch above (`baseId`) without calling the seam, and they say
  // which branch holds a node: only then do branches resolve lazily.
  const lazy = options.getResolvedId === undefined && idScope === 'surface'

  let rootNodes: N[] = []
  let lastRootDefs: readonly N['def'][] | null = null
  const lastGraftDefs = new WeakMap<N, readonly N['def'][]>()
  const branches = new WeakMap<N, BranchState<N>>()
  // Built when first asked for after the tree changes, in def order, first
  // registration winning: each def's node in the resolved part of the tree,
  // and each def under an unresolved branch's defs to that branch.
  let defIndex: DefIndex<N> | null = null
  // Ids that don't follow the Definition Path (eager trees only).
  let idToNode: Map<string, N> | null = null
  const invalidate = (): void => {
    defIndex = null
    idToNode = null
  }

  const pendingOf = (node: N): readonly N['def'][] | null =>
    branches.get(node)?.pending ?? null
  const validate =
    process.env.NODE_ENV !== 'production'
      ? createTreeValidation<N>(idScope, pendingOf)
      : null

  let reveals = 0
  let revealScheduled = false
  const revealListeners = new Set<() => void>()
  // What each def's `getNodes` gave this tree: called once per def object.
  const calledDefs = new WeakMap<N['def'], readonly N['def'][]>()
  // Loader rows waiting for their unread branch.
  const deferredRows = new WeakMap<N, readonly N['def'][]>()

  const callGetNodes = (def: N['def']): readonly N['def'][] => {
    let defs = calledDefs.get(def)
    if (!defs) {
      defs = (getNodesOf(def)?.() ?? []) as readonly N['def'][]
      calledDefs.set(def, defs)
    }
    return defs
  }

  /** Records what `getNodes` gave `node`; a lazy tree publishes a reveal. */
  const noteRead = (node: N, defs: readonly N['def'][]): void => {
    if (markRead(node, defs) === 0 || !lazy) return
    reveals += 1
    if (revealScheduled || revealListeners.size === 0) return
    revealScheduled = true
    queueMicrotask(() => {
      revealScheduled = false
      for (const listener of revealListeners) listener()
    })
  }

  /**
   * Reads `node`, an unread branch: its def's `getNodes` defs, with the
   * loader rows that waited for it after them.
   */
  const read = (node: N): readonly N['def'][] => {
    const own = callGetNodes(node.def)
    const rows = deferredRows.get(node)
    deferredRows.delete(node)
    const defs = rows && rows.length > 0 ? [...own, ...rows] : own
    if (defs.length > 0) lastGraftDefs.set(node, defs)
    else lastGraftDefs.delete(node)
    noteRead(node, own)
    if (defs !== own) markGrafted(node)
    return defs
  }

  const resolveBranch = (node: N, state: BranchState<N>): N[] => {
    const unread = isUnread(node)
    const defs = unread ? read(node) : state.pending
    if (defs) {
      state.pending = null
      state.children = reconcile(
        state.children,
        defs,
        node,
        node.definitionPath,
        node.id,
      )
      invalidate()
    }
    // Checked in development as it's read, as production reads it.
    if (unread && validate) validate.graft(node, rootNodes)
    return state.children
  }

  const create = (
    def: N['def'],
    parent: N | null,
    basePath: readonly string[],
    baseId: string | null,
    index: number,
    definitionKey: string,
    knownPath: string[] | null,
    id: string,
  ): N => {
    const definitionPath = knownPath ?? [...basePath, definitionKey]
    const getNodes = hasGetNodes(def)
    // `getNodes` is called when the branch resolves; an eager tree's now.
    const childDefs = (
      getNodes ? (lazy ? [] : callGetNodes(def)) : nodesOf(def)
    ) as readonly N['def'][]
    const branch = contributesDefinitionPath(def)
    const depth = parent ? parent.depth + 1 : 0
    let node: N
    if (lazy && branch) {
      const state: BranchState<N> = {
        children: [],
        pending: childDefs.length > 0 ? childDefs : null,
      }
      // An own accessor, so a spread of the node reads its children too.
      node = {
        def,
        kind: def.kind,
        definitionKey,
        definitionPath,
        parent,
        get children(): N[] {
          return state.pending || isUnread(node)
            ? resolveBranch(node, state)
            : state.children
        },
        depth,
        index,
        id,
      } as unknown as N
      branches.set(node, state)
    } else {
      node = {
        def,
        kind: def.kind,
        definitionKey,
        definitionPath,
        parent,
        children: [],
        depth,
        index,
        id,
      } as unknown as N
      if (childDefs.length > 0) {
        node.children = reconcile(
          [],
          childDefs,
          node,
          branch ? definitionPath : basePath,
          branch ? id : baseId,
        )
      }
      if (getNodes) noteRead(node, childDefs)
    }
    if (childDefs.length > 0) lastGraftDefs.set(node, childDefs)
    return node
  }

  /** Swaps a matched node's def in place, and its children's after it. */
  const update = (
    node: N,
    def: N['def'],
    index: number,
    basePath: readonly string[],
    baseId: string | null,
    definitionKey: string,
    knownPath: string[] | null,
    id: string,
  ): void => {
    const definitionPath = knownPath ?? node.definitionPath
    const state = branches.get(node)
    const getNodes = hasGetNodes(def)
    // Rows waiting for the branch came from its old def's loader.
    if (
      (node.def as { asyncNodes?: unknown }).asyncNodes !==
      (def as { asyncNodes?: unknown }).asyncNodes
    ) {
      deferredRows.delete(node)
    }
    if (state && (getNodes || hasGetNodes(node.def))) {
      // A branch that was read keeps counting what it held until its new
      // `getNodes` is read; what its old def authored tells what that was
      // (nothing, for one that wasn't read).
      markUnread(node, authoredDefs(node) ?? null, state.children)
    }
    node.def = def
    node.definitionKey = definitionKey
    node.definitionPath = definitionPath
    node.index = index
    node.id = id
    if (state) {
      // Resolved when they're next read; `getNodes` is called then.
      if (getNodes) {
        state.pending = null
        lastGraftDefs.delete(node)
      } else {
        const childDefs = nodesOf(def) as readonly N['def'][]
        state.pending = childDefs
        lastGraftDefs.set(node, childDefs)
      }
      return
    }
    const childDefs = (
      getNodes ? callGetNodes(def) : nodesOf(def)
    ) as readonly N['def'][]
    if (getNodes) noteRead(node, childDefs)
    if (childDefs.length === 0 && node.children.length === 0) return
    const branch = contributesDefinitionPath(def)
    node.children = reconcile(
      node.children,
      childDefs,
      node,
      branch ? definitionPath : basePath,
      branch ? id : baseId,
    )
    lastGraftDefs.set(node, childDefs)
  }

  /**
   * A def's identity under `parent`. With lazy ids the path is left out
   * (`null`): a node matched by id already has it, and `create` builds it.
   */
  const identify = (
    def: N['def'],
    parent: N | null,
    basePath: readonly string[],
    baseId: string | null,
    index: number,
  ): { definitionKey: string; definitionPath: string[] | null; id: string } => {
    if (lazy) {
      const definitionKey = definitionKeyForDef(def)
      return {
        definitionKey,
        definitionPath: null,
        id: surfaceResolvedId(baseId, definitionKey),
      }
    }
    return prospectiveIdentity(def, parent, basePath, index, getResolvedId)
  }

  /**
   * Reconciles `existing` against `defs` under `parent`, whose descendants'
   * paths start with `basePath` and, with lazy ids, their ids with `baseId`.
   * Returns `existing` itself when nothing changed.
   */
  const reconcile = (
    existing: N[],
    defs: readonly N['def'][],
    parent: N | null,
    basePath: readonly string[],
    baseId: string | null,
  ): N[] => {
    const count = defs.length
    if (existing.length === 0) {
      if (count === 0) return existing
      invalidate()
      return defs.map((def, index) => {
        const { definitionKey, definitionPath, id } = identify(
          def,
          parent,
          basePath,
          baseId,
          index,
        )
        return create(
          def,
          parent,
          basePath,
          baseId,
          index,
          definitionKey,
          definitionPath,
          id,
        )
      })
    }

    // Positional pass: content re-supplied in the same order (fresh defs of
    // the same rows) matches each node at its own index, with no buckets.
    // It stops at the first index that doesn't match; nodes it updated
    // before that read as matched below.
    let changed = false
    if (existing.length === count) {
      let index = 0
      for (; index < count; index += 1) {
        const def = defs[index]!
        const node = existing[index]!
        // A lazy id is the branch above's and the key: the same def is the
        // same node.
        if (!lazy || node.def !== def) {
          if (node.kind !== def.kind) break
          const identity = identify(def, parent, basePath, baseId, index)
          if (identity.id !== node.id) break
          if (
            node.def !== def ||
            !samePath(node.definitionPath, identity.definitionPath)
          ) {
            update(
              node,
              def,
              index,
              basePath,
              baseId,
              identity.definitionKey,
              identity.definitionPath,
              identity.id,
            )
            changed = true
            continue
          }
        }
        if (node.index !== index) {
          node.index = index
          changed = true
        }
      }
      if (index === count) {
        if (!changed) return existing
        invalidate()
        return existing.slice()
      }
    }

    invalidate()
    const buckets = new Map<string, N[]>()
    for (const node of existing) {
      const bucket = buckets.get(node.id)
      if (bucket) bucket.push(node)
      else buckets.set(node.id, [node])
    }

    const identities = defs.map((def, index) =>
      identify(def, parent, basePath, baseId, index),
    )
    const matches: Array<N | undefined> = []
    const matched = new Set<N>()
    for (const [index, def] of defs.entries()) {
      // Kind participates in matching (not just id): a kind mismatch must
      // not consume the candidate, so a later same-kind def can still match.
      const node = buckets
        .get(identities[index]!.id)
        ?.find(
          (candidate) => !matched.has(candidate) && candidate.kind === def.kind,
        )
      if (node) matched.add(node)
      matches.push(node)
    }

    let unchanged = existing.length === count && matched.size === count
    const result = defs.map((def, index) => {
      const node = matches[index]
      const { definitionKey, definitionPath, id } = identities[index]!
      if (!node) {
        return create(
          def,
          parent,
          basePath,
          baseId,
          index,
          definitionKey,
          definitionPath,
          id,
        )
      }
      if (node.def === def && samePath(node.definitionPath, definitionPath)) {
        if (existing[index] !== node || node.index !== index) unchanged = false
        node.index = index
        return node
      }
      unchanged = false
      update(
        node,
        def,
        index,
        basePath,
        baseId,
        definitionKey,
        definitionPath,
        id,
      )
      return node
    })
    return unchanged ? existing : result
  }

  const baseOf = (node: N): readonly string[] =>
    contributesDefinitionPath(node.def)
      ? node.definitionPath
      : node.parent
        ? baseOf(node.parent)
        : NO_PATH

  const baseIdOf = (node: N): string | null =>
    contributesDefinitionPath(node.def)
      ? node.id
      : node.parent
        ? baseIdOf(node.parent)
        : null

  /** Maps each id to its first node, parents first (eager trees only). */
  const indexIds = (nodes: readonly N[], map: Map<string, N>): void => {
    for (const node of nodes) {
      if (!map.has(node.id)) map.set(node.id, node)
      if (node.children.length > 0) indexIds(node.children, map)
    }
  }

  /** The first node with `id`, by its Definition Path (lazy ids only). */
  const findById = (nodes: readonly N[], id: string): N | undefined => {
    for (const node of nodes) {
      if (node.id === id) return node
      if (contributesDefinitionPath(node.def)) {
        // A branch's descendants' ids are its own, a `/` and more.
        if (
          id.length <= node.id.length ||
          id.charCodeAt(node.id.length) !== 0x2f ||
          !id.startsWith(node.id)
        ) {
          continue
        }
      }
      // Containers and tree items share their parent's base.
      const found = node.children.length > 0 && findById(node.children, id)
      if (found) return found
    }
    return undefined
  }

  /** `def`'s child defs as this tree reads them (`readChildDefs`). */
  const readChildDefs = (def: N['def']): readonly N['def'][] | undefined =>
    hasGetNodes(def)
      ? calledDefs.get(def)
      : (nodesOf(def) as readonly N['def'][])

  /** Indexes `defs`, under the unresolved `branch`, to it. */
  const indexPending = (
    defs: readonly AnyNodeDef[],
    branch: N,
    index: DefIndex<N>,
    replacing: N | null,
  ): void => {
    for (const def of defs) {
      const holder = index.pending.get(def)
      if (holder === undefined || holder === replacing) {
        index.pending.set(def, branch)
      }
      const children = readChildDefs(def) ?? NO_DEFS
      if (children.length > 0) indexPending(children, branch, index, replacing)
    }
  }

  /**
   * Indexes the rows grafted under `nodes`, the children an unresolved
   * `branch` last resolved, to it: a graft under a child whose def stays
   * survives the branch's read.
   */
  const indexGrafted = (
    nodes: readonly N[],
    branch: N,
    index: DefIndex<N>,
    replacing: N | null,
  ): void => {
    for (const node of nodes) {
      if (!hasGraftUnder(node)) continue
      const children = branches.get(node)?.children ?? node.children
      for (const child of children) {
        const holder = index.pending.get(child.def)
        if (holder === undefined || holder === replacing) {
          index.pending.set(child.def, branch)
        }
      }
      indexGrafted(children, branch, index, replacing)
    }
  }

  /** Indexes resolved `nodes` and their children, never resolving one. */
  const indexResolved = (
    nodes: readonly N[],
    index: DefIndex<N>,
    replacing: N | null,
  ): void => {
    for (const node of nodes) {
      if (!index.nodes.has(node.def)) index.nodes.set(node.def, node)
      // A lookup by def never calls `getNodes`.
      if (isUnread(node)) continue
      const pending = pendingOf(node)
      if (pending) {
        indexPending(pending, node, index, replacing)
        indexGrafted(branches.get(node)!.children, node, index, replacing)
      } else if (node.children.length > 0) {
        indexResolved(node.children, index, replacing)
      }
    }
  }

  /**
   * The node for `def`: from the index, resolving only the branches on the
   * way to it when it's under one that hasn't resolved. A miss resolves
   * nothing.
   */
  const lookupDef = (def: N['def']): N | undefined => {
    let index = defIndex
    if (!index) {
      index = { nodes: new Map(), pending: new Map() }
      indexResolved(rootNodes, index, null)
      defIndex = index
    }
    for (;;) {
      const node = index.nodes.get(def)
      if (node) return node
      const branch = index.pending.get(def)
      if (!branch) return undefined
      // Resolving it changes the tree; index what it resolved instead of
      // building the index again.
      index.pending.delete(def)
      const children = branch.children
      defIndex = index
      indexResolved(children, index, branch)
    }
  }

  return {
    getResolvedId,
    idScope,
    get rootNodes() {
      return rootNodes
    },
    setContent(defs) {
      if (defs === lastRootDefs) return
      const before = rootNodes
      rootNodes = reconcile(rootNodes, defs, null, NO_PATH, null)
      lastRootDefs = defs
      if (validate && rootNodes !== before) validate.content(rootNodes)
    },
    graft(parent, defs) {
      if (defs === lastGraftDefs.get(parent)) return
      const state = branches.get(parent)
      // The branch's own defs, from `getNodes`, say what was grafted.
      if (state && isUnread(parent)) {
        read(parent)
        if (defs === lastGraftDefs.get(parent)) return
      }
      // An unresolved branch reconciles from the children it last resolved.
      const existing = state ? state.children : parent.children
      const next = reconcile(
        existing,
        defs,
        parent,
        baseOf(parent),
        baseIdOf(parent),
      )
      let changed = next !== existing
      if (state) {
        if (state.pending) {
          changed = true
          invalidate()
        }
        state.children = next
        state.pending = null
      } else parent.children = next
      lastGraftDefs.set(parent, defs)
      if (!sameMembers(defs, readAuthoredDefs(parent))) markGrafted(parent)
      if (validate && changed) validate.graft(parent, rootNodes)
    },
    getNodeForDef<D extends N['def']>(def: D) {
      // node was built from (or cached under) this exact def; def === node.def
      return lookupDef(def) as (N & { def: D; kind: D['kind'] }) | undefined
    },
    getNodeById(id) {
      if (lazy) return findById(rootNodes, id)
      if (!idToNode) {
        idToNode = new Map()
        indexIds(rootNodes, idToNode)
      }
      return idToNode.get(id)
    },
    readChildDefs,
    deferGraft(parent, rows) {
      if (rows && rows.length > 0) deferredRows.set(parent, rows)
      else deferredRows.delete(parent)
    },
    get reveals() {
      return reveals
    },
    subscribeReveals(listener) {
      revealListeners.add(listener)
      return () => {
        revealListeners.delete(listener)
      }
    },
  }
}
