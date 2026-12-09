import { slugify } from '../text/normalize.js'
import { isContainerDef } from './container.js'
import type {
  AnyMenuNode,
  GetResolvedIdFn,
  MenuIdScope,
  MenuNode,
  UnresolvedMenuNode,
} from './menu-node.js'
import type { AnyNodeDef } from './node-def-map.js'

// The Menu Tree's resolution functions are generic over the framework's Menu
// Node `N`. Resolution creates the nodes, so `N` carries the Menu Node fields
// and nothing else.

/** The defs a def of type `D` holds as children (`nodes`). */
export type ChildNodeDef<D> = D extends { nodes?: readonly (infer C)[] }
  ? 'nodes' extends keyof D
    ? C
    : never
  : never

/**
 * Whether `value` has a node's `children`, without reading a lazy branch's
 * (its own getter), which would resolve it: `getNodes` is called only when
 * the branch is needed.
 */
function hasChildren(value: object): boolean {
  const own = Object.getOwnPropertyDescriptor(value, 'children')
  if (!own) return Array.isArray((value as { children?: unknown }).children)
  return own.get !== undefined || Array.isArray(own.value)
}

export function isMenuNode<N extends MenuNode<AnyNodeDef, N> = AnyMenuNode>(
  value: unknown,
): value is N {
  return (
    typeof value === 'object' &&
    value !== null &&
    'def' in value &&
    typeof (value as N).id === 'string' &&
    typeof (value as N).definitionKey === 'string' &&
    Array.isArray((value as N).definitionPath) &&
    hasChildren(value) &&
    typeof (value as N).depth === 'number' &&
    'parent' in value
  )
}

const isSafeCodeUnit = (codeUnit: number): boolean =>
  (codeUnit >= 0x41 && codeUnit <= 0x5a) ||
  (codeUnit >= 0x61 && codeUnit <= 0x7a) ||
  (codeUnit >= 0x30 && codeUnit <= 0x39) ||
  codeUnit === 0x2e ||
  codeUnit === 0x5f ||
  codeUnit === 0x7e ||
  codeUnit === 0x2d

/**
 * One Definition Path entry as it appears in a surface-scoped Resolved ID.
 * An entry with nothing to encode (the usual slug) is returned as it is.
 */
function encodeDefinitionPathEntry(entry: string): string {
  let index = 0
  while (index < entry.length && isSafeCodeUnit(entry.charCodeAt(index))) {
    index += 1
  }
  if (index === entry.length) return entry
  let encoded = entry.slice(0, index)
  for (; index < entry.length; index += 1) {
    const codeUnit = entry.charCodeAt(index)
    encoded += isSafeCodeUnit(codeUnit)
      ? entry[index]
      : `%${codeUnit.toString(16).padStart(4, '0')}`
  }
  return encoded
}

/** Default Resolved ID, using surface-scoped encoded paths unless menu scope is selected. */
export function defaultGetResolvedId(
  node: { definitionKey: string; definitionPath: readonly string[] },
  idScope: MenuIdScope = 'surface',
): string {
  if (idScope === 'menu') return node.definitionKey
  let id: string | null = null
  for (const entry of node.definitionPath) id = surfaceResolvedId(id, entry)
  return id ?? ''
}

/**
 * The default surface-scoped Resolved ID of a node with Definition Key `key`
 * under the branch whose Resolved ID is `baseId` (`null` at the root): the
 * branch's id, a `/` and the encoded key.
 */
export function surfaceResolvedId(baseId: string | null, key: string): string {
  const encoded = encodeDefinitionPathEntry(key)
  return baseId === null ? encoded : `${baseId}/${encoded}`
}

/** Definition Key for a def: explicit `id` verbatim, else slugified `value`. */
export function definitionKeyForDef(def: AnyNodeDef): string {
  if (isContainerDef(def) || def.kind === 'separator') return def.id
  return def.id ?? slugify(def.value)
}

const NO_CHILDREN: readonly never[] = []

const warnedBoth = /* @__PURE__ */ new WeakSet<object>()

/**
 * A submenu's or subpage's `getNodes`, if it has one. In development, warns
 * once per def that has `nodes` too: `getNodes` wins.
 */
export function getNodesOf(
  def: AnyNodeDef,
): (() => readonly AnyNodeDef[]) | undefined {
  if (def.kind !== 'submenu' && def.kind !== 'subpage') return undefined
  const { getNodes } = def
  if (
    process.env.NODE_ENV !== 'production' &&
    getNodes &&
    def.nodes !== undefined &&
    !warnedBoth.has(def)
  ) {
    warnedBoth.add(def)
    console.warn(
      `[PopupMenu] The ${def.kind} "${definitionKeyForDef(def)}" has both \`nodes\` and \`getNodes\`: \`getNodes\` is used, and \`nodes\` ignored.`,
    )
  }
  return getNodes
}

/** Whether `def` is a submenu or subpage with `getNodes`. */
export function hasGetNodes(def: AnyNodeDef): boolean {
  return (
    (def.kind === 'submenu' || def.kind === 'subpage') &&
    def.getNodes !== undefined
  )
}

/**
 * A def's `nodes`: the child defs it holds itself, in def order. Empty for
 * leaf kinds, and for a branch with `getNodes`, whose child defs are known
 * only once the Menu Tree calls it, per node (`authoredDefs`).
 */
export function nodesOf<D extends AnyNodeDef>(
  def: D,
): readonly ChildNodeDef<D>[] {
  // A def's `nodes` hold its framework's child defs.
  type Children = readonly ChildNodeDef<D>[]
  if (isContainerDef(def)) return def.nodes as unknown as Children
  switch (def.kind) {
    case 'submenu':
    case 'subpage':
      if (def.getNodes) return NO_CHILDREN as Children
      return (def.nodes ?? NO_CHILDREN) as unknown as Children
    case 'tree-item':
      return (def.nodes ?? NO_CHILDREN) as unknown as Children
    default:
      return NO_CHILDREN as Children
  }
}

/** Kinds whose Definition Key is part of their descendants' definition paths. */
export function contributesDefinitionPath(def: AnyNodeDef): boolean {
  return def.kind === 'submenu' || def.kind === 'subpage'
}

/**
 * Resolve a def list into node instances under `parent`.
 * `basePath` is the path segments contributed by ancestors (the parent's
 * `definitionPath` when the parent contributes a segment, otherwise the parent's
 * own base path); pass `[]` for roots.
 */
export function resolveNodeDefs<
  N extends MenuNode<AnyNodeDef, N> = AnyMenuNode,
>(
  defs: readonly N['def'][],
  parent: NoInfer<N> | null,
  basePath: readonly string[],
  getResolvedId: NoInfer<GetResolvedIdFn<N>>,
): N[] {
  return defs.map((def, index) => {
    const definitionKey = definitionKeyForDef(def)
    const definitionPath = [...basePath, definitionKey]
    const unresolved = {
      def,
      kind: def.kind,
      definitionKey,
      definitionPath,
      parent,
      children: [],
      depth: parent ? parent.depth + 1 : 0,
      index,
    } as unknown as UnresolvedMenuNode<N>
    // Call the seam before spreading so the node reflects any reads the seam
    // performs on the final definitional facts (spread-then-call would copy
    // the fields before the seam runs).
    const id = getResolvedId(unresolved)
    const node = { ...unresolved, id } as N
    node.children = resolveNodeDefs<N>(
      (getNodesOf(def)?.() ?? nodesOf(def)) as readonly N['def'][],
      node,
      contributesDefinitionPath(def) ? node.definitionPath : basePath,
      getResolvedId,
    )
    return node
  })
}
