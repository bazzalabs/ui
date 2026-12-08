import type { MenuIdScope, MenuNode } from './menu-node.js'
import type { AnyNodeDef } from './node-def-map.js'
import {
  contributesDefinitionPath,
  definitionKeyForDef,
  nodesOf,
  surfaceResolvedId,
} from './resolve.js'
import { isUnread } from './subtree.js'

/** What one surface's rows add to the checks: kept so they can be taken back. */
interface SurfaceRecord {
  /** The branch whose children it checked; `null` for the root. */
  branch: object | null
  /** Kind, Definition Key, Resolved ID and key scope of each row. */
  rows: Array<{ kind: string; key: string; id: string; scope: string }>
  /** The records of the branches (surfaces) under it. */
  surfaces: SurfaceRecord[]
}

/** How many rows hold a value, and the kind of one of them. */
interface Holders {
  kind: string
  count: number
}

export interface TreeValidation<N> {
  /** Checks the whole tree, after its root content changed. */
  content(rootNodes: readonly N[]): void
  /** Checks again the surface `parent` is in, after a graft under it. */
  graft(parent: N, rootNodes: readonly N[]): void
}

/**
 * Checks a Menu Tree in development: empty Definition Keys, a Definition Key
 * twice in one scope (the surface, or the whole menu with `idScope: 'menu'`)
 * and a Resolved ID twice in the menu, each warned once for the resolver's
 * life. Each surface's rows are kept, so a graft checks again only the
 * surface it changed. Branches whose children haven't resolved yet are read
 * from their defs (`pendingOf`), so checking never resolves them:
 * development and production resolve the same nodes. A `getNodes` branch
 * is checked once the resolver calls it, so development calls it when
 * production does. Only the resolver
 * imports it, behind `process.env.NODE_ENV !== 'production'`, so production
 * bundles drop it.
 */
export function createTreeValidation<N extends MenuNode<AnyNodeDef, N>>(
  idScope: MenuIdScope,
  pendingOf: (node: N) => readonly N['def'][] | null,
): TreeValidation<N> {
  const warnedIds = new Set<string>()
  const warnedKeys = new Map<string, Set<string>>()
  let warnedEmptyKey = false
  let warnedEmptyId = false
  // Every row the tree holds now, by Resolved ID and by scope and key.
  const ids = new Map<string, Holders>()
  const keysByScope = new Map<string, Map<string, Holders>>()
  // The record of each branch the last check reached and checked as a
  // surface of its own: a record leaves it when it's dropped, so a branch
  // here is in the tree as that check saw it.
  const records = new WeakMap<object, SurfaceRecord>()
  let root: SurfaceRecord | null = null

  const rootScope = idScope === 'menu' ? 'menu' : 'root surface'
  const surfaceScope = (path: readonly string[]): string =>
    idScope === 'menu' ? 'menu' : `surface "${path.join('/')}"`

  const hold = (holders: Map<string, Holders>, value: string, kind: string) => {
    const held = holders.get(value)
    if (held) held.count += 1
    else holders.set(value, { kind, count: 1 })
    return held
  }

  const add = (
    record: SurfaceRecord,
    kind: string,
    key: string,
    id: string,
    scope: string,
  ) => {
    record.rows.push({ kind, key, id, scope })
    if (key === '' && !warnedEmptyKey) {
      warnedEmptyKey = true
      console.warn(
        `[PopupMenu] Empty Definition Key in ${kind} definition (${scope}).`,
      )
    }
    let keys = keysByScope.get(scope)
    if (!keys) {
      keys = new Map()
      keysByScope.set(scope, keys)
    }
    const keyHolder = hold(keys, key, kind)
    if (keyHolder) {
      let warned = warnedKeys.get(scope)
      if (!warned) {
        warned = new Set()
        warnedKeys.set(scope, warned)
      }
      if (!warned.has(key)) {
        warned.add(key)
        console.warn(
          `[PopupMenu] Duplicate Definition Key "${key}" in ${scope}; ${keyHolder.kind} and ${kind} definitions conflict.`,
        )
      }
    }
    if (id === '' && !warnedEmptyId) {
      warnedEmptyId = true
      console.warn(`[PopupMenu] Empty Resolved ID for ${kind} definition.`)
    }
    const idHolder = hold(ids, id, kind)
    if (idHolder && !warnedIds.has(id)) {
      warnedIds.add(id)
      console.warn(
        `[PopupMenu] Duplicate Resolved ID "${id}" in menu scope; ${idHolder.kind} and ${kind} definitions conflict.`,
      )
    }
  }

  const release = (
    holders: Map<string, Holders> | undefined,
    value: string,
  ) => {
    const held = holders?.get(value)
    if (!held) return
    held.count -= 1
    if (held.count === 0) holders?.delete(value)
  }

  /** Takes back what a record's rows, and its surfaces', added. */
  const drop = (record: SurfaceRecord) => {
    for (const row of record.rows) {
      release(keysByScope.get(row.scope), row.key)
      release(ids, row.id)
    }
    for (const surface of record.surfaces) drop(surface)
    record.rows = []
    record.surfaces = []
    if (record.branch && records.get(record.branch) === record) {
      records.delete(record.branch)
    }
  }

  // Unresolved defs only exist under a branch with default surface-scoped
  // ids, so their ids follow from the branch's.
  const checkDefs = (
    defs: readonly AnyNodeDef[],
    record: SurfaceRecord,
    scope: string,
    basePath: readonly string[],
    baseId: string,
  ): void => {
    for (const def of defs) {
      const key = definitionKeyForDef(def)
      const id = surfaceResolvedId(baseId, key)
      add(record, def.kind, key, id, scope)
      const children = nodesOf(def)
      if (children.length === 0) continue
      if (contributesDefinitionPath(def)) {
        const path = [...basePath, key]
        checkDefs(children, record, surfaceScope(path), path, id)
      } else checkDefs(children, record, scope, basePath, baseId)
    }
  }

  /** Checks a branch's children as a surface of its own. */
  const checkSurface = (branch: N, record: SurfaceRecord): void => {
    records.set(branch, record)
    // A `getNodes` branch not called yet: checked when it is (`graft`).
    if (isUnread(branch)) return
    const scope = surfaceScope(branch.definitionPath)
    const pending = pendingOf(branch)
    if (pending) {
      checkDefs(pending, record, scope, branch.definitionPath, branch.id)
    } else checkNodes(branch.children, record, scope)
  }

  const checkNodes = (
    nodes: readonly N[],
    record: SurfaceRecord,
    scope: string,
  ): void => {
    for (const node of nodes) {
      add(record, node.kind, node.definitionKey, node.id, scope)
      if (contributesDefinitionPath(node.def)) {
        const surface: SurfaceRecord = { branch: node, rows: [], surfaces: [] }
        record.surfaces.push(surface)
        checkSurface(node, surface)
      } else checkNodes(node.children, record, scope)
    }
  }

  const content = (rootNodes: readonly N[]): void => {
    if (root) drop(root)
    root = { branch: null, rows: [], surfaces: [] }
    checkNodes(rootNodes, root, rootScope)
  }

  return {
    content,
    graft(parent, rootNodes) {
      // The nearest branch the last checks reached as a surface of its own.
      // One checked from its parent's defs is part of a surface above it,
      // and one that left the tree has no record: with none above it, the
      // whole tree is checked again.
      let current: N | null = parent
      while (current) {
        const record = records.get(current)
        if (record && contributesDefinitionPath(current.def)) {
          drop(record)
          checkSurface(current, record)
          return
        }
        current = current.parent
      }
      content(rootNodes)
    },
  }
}
