import type { AsyncNodesConfig, NodeDef } from './types.js'

// ============================================================================
// defineNodes
// ============================================================================
// Data-first content, typed node by node. Each def is checked against the def
// of its own `kind` (`DefOfKind`), down through the `nodes` of containers and
// branches, and its literal types (ids, values, the tuple's order) are kept.
// A `content` array annotated as `NodeDef[]` gets the same per-kind checks;
// an unannotated array loses them (its `kind`s widen to `string`), and so do
// defs built by a helper or `.map()` and then checked only against the union.

/** The node def of `kind` `K`. */
type DefOfKind<K> = Extract<NodeDef, { kind: K }>

/**
 * The fields of `Actual` that `Expected` doesn't have, typed `never`: a value
 * for one fails at that field. A field typed only `undefined` isn't one:
 * TypeScript adds `field?: undefined` to each object of a union of object
 * literals for the fields of the others (a ternary or a `.map()` that builds
 * two kinds).
 */
type NoExtraFields<Actual, Expected> = {
  [P in Exclude<keyof Actual, keyof Expected> as [Actual[P]] extends [undefined]
    ? never
    : P]: never
}

/**
 * `{ [Key]?: … }` with the nodes `N[Key]` holds each checked against its own
 * kind, when it holds an array of them (and `undefined` or nothing besides).
 */
type CheckedNodesField<N, Key extends PropertyKey> = Key extends keyof N
  ? [NonNullable<N[Key]>] extends [never]
    ? unknown
    : NonNullable<N[Key]> extends infer Nodes extends readonly unknown[]
      ? { [P in Key]?: CheckedNodes<Nodes> }
      : unknown
  : unknown

/**
 * A loader config, checked against the config of its own `type`, with its
 * `placeholderNodes` checked as nodes. `undefined` as it is.
 */
type CheckedAsyncNodes<A> = A extends { type: infer Type }
  ? A &
      NoExtraFields<A, Extract<AsyncNodesConfig, { type: Type }>> &
      CheckedNodesField<A, 'placeholderNodes'>
  : A

/** `{ asyncNodes?: … }`, its loader config checked, when `N` has one. */
type CheckedAsyncNodesField<N> = 'asyncNodes' extends keyof N
  ? [NonNullable<N['asyncNodes']>] extends [never]
    ? unknown
    : { asyncNodes?: CheckedAsyncNodes<NonNullable<N['asyncNodes']>> }
  : unknown

/**
 * A node def checked against the def of its own `kind`: no field that kind
 * doesn't have, its loader (`asyncNodes`) against its own `type`, and the
 * nodes it holds (`nodes`, a query loader's `placeholderNodes`) each against
 * their own kind, set or not (`cond ? [...] : undefined`).
 */
type CheckedNode<N> = N extends { kind: infer Kind }
  ? N &
      NoExtraFields<N, DefOfKind<Kind>> &
      CheckedNodesField<N, 'nodes'> &
      CheckedAsyncNodesField<N>
  : N

/** Each node def of `Nodes`, checked against its own kind (`CheckedNode`). */
type CheckedNodes<Nodes extends readonly unknown[]> = {
  [I in keyof Nodes]: CheckedNode<Nodes[I]>
}

/**
 * Defines data-first `content` with each node checked against its own kind:
 * a field its kind doesn't have (an `href` on an `item`, a `render` on a
 * `subpage`) fails at that field, in groups, submenus and subpages too, and
 * the render callbacks get their parameters' types. It returns its argument
 * as it is, with its literal types (ids, values, kinds) kept, so it can be
 * passed as `content` or nested in another def's `nodes`. The result is a
 * literal tuple: annotate it `NodeDef[]`
 * (`const nodes: NodeDef[] = defineNodes([...])`) when the array changes
 * later (a `push`, a state setter that adds a node).
 *
 * @example
 * const nodes = DropdownMenu.defineNodes([
 *   { kind: 'item', value: 'Copy', render: ({ props }) => <DropdownMenu.Item {...props}>Copy</DropdownMenu.Item> },
 *   { kind: 'separator', id: 'separator' },
 * ])
 */
export function defineNodes<const Nodes extends NodeDef[]>(
  nodes: Nodes & CheckedNodes<Nodes>,
): Nodes {
  return nodes
}
