import type { ContainingNode } from '../elements/element-registry.js'
import type { LayerEnvironment } from './environment.js'

/** An attribute a popup puts on the page outside it while it's open. */
export interface OutsideMark {
  /** Its name: Base UI's marker, or `aria-hidden` (UI-770). */
  readonly name: string
  /** The value it sets. */
  readonly value: string
  /**
   * Whether an element carries it already, from its value (`null` when
   * absent): one that does was marked before ours, and keeps its mark.
   * @default present at all
   */
  readonly isSet?: (value: string | null) => boolean
}

/** Base UI's `data-base-ui-inert` marker (D3): its own popups read it. */
export const BASE_UI_MARKER: OutsideMark = {
  name: 'data-base-ui-inert',
  value: '',
}

/**
 * `aria-hidden="true"` (`hideOutside`, D3), as Base UI's `markOthers` sets
 * it: an element already hidden (any value but `"false"`) stays as it was,
 * and is never shown by us. Counted apart from Base UI's own, as the
 * marker is (the known edge on `MarkCounts`).
 */
export const ARIA_HIDDEN: OutsideMark = {
  name: 'aria-hidden',
  value: 'true',
  isSet: (value) => value !== null && value !== 'false',
}

/**
 * How often each element is marked with one attribute on one page, and the
 * elements that carried it before ours (`kept`), whose marks we never
 * remove.
 *
 * Known edge (README 2026-11-29, revisited at UI-701): these counts are
 * ours alone. Base UI keeps its own (its `markOthers` isn't exported), so
 * one of our popups and a Base UI popup of the consumer's that mark the
 * same element don't see each other's marks: the one that releases first
 * may take off a mark the other still needs, or, when Base UI marked it
 * first, ours leave it on for Base UI to take off.
 */
interface MarkCounts<N> {
  readonly counts: Map<N, number>
  readonly kept: Set<N>
}

/** Each page's counts (by its root), by attribute. */
const pages = /* @__PURE__ */ new WeakMap<
  object,
  Map<string, MarkCounts<unknown>>
>()

function countsOf<N extends object>(root: N, name: string): MarkCounts<N> {
  let marks = pages.get(root)
  if (!marks) {
    marks = new Map()
    pages.set(root, marks)
  }
  let counts = marks.get(name) as MarkCounts<N> | undefined
  if (!counts) {
    counts = { counts: new Map(), kept: new Set() }
    marks.set(name, counts as MarkCounts<unknown>)
  }
  return counts
}

const isPresent = (value: string | null) => value !== null

/**
 * Puts `mark` on the page outside `inside`, as Base UI's `markOthers` does
 * for an open popup's focus manager, and returns what takes it off. The
 * page is the one holding the first of `inside` (its document's body, an
 * iframe's for a popup portaled into one).
 *
 * From the page's root, it goes down through each element holding one of
 * `inside` (an element inside a shadow root stands for its host), and marks
 * every other element it passes: the siblings along the way, never what
 * they hold. So the marks follow how the page nests: a popup portaled
 * inside another's container marks that one's other elements. `<script>`
 * elements are passed over. An element is marked once however many popups
 * mark it, until the last of them releases it, and a mark that was there
 * before ours stays.
 */
export function markOutside<N extends ContainingNode<N> & object, E>(
  environment: LayerEnvironment<N, E>,
  inside: readonly (N | null)[],
  mark: OutsideMark,
): () => void {
  const first = inside.find((node) => node !== null) ?? null
  const root = first ? environment.markRoot(first) : null
  if (!root) return () => {}
  const page = countsOf(root, mark.name)
  const isSet = mark.isSet ?? isPresent
  const avoid = inside
    .map((node) => {
      if (!node) return null
      if (root.contains(node)) return node
      const host = environment.shadowHost(node)
      return host && root.contains(host) ? host : null
    })
    .filter((node): node is N => node !== null)
  // The elements holding them, up to the page
  const holding = new Set<N>()
  for (const node of avoid) {
    for (
      let ancestor: N | null = node;
      ancestor && !holding.has(ancestor);
      ancestor = environment.parentOf(ancestor)
    ) {
      holding.add(ancestor)
    }
  }
  const stop = new Set(avoid)
  const outside: N[] = []
  const walk = (parent: N) => {
    if (stop.has(parent)) return
    for (const child of environment.childElements(parent)) {
      if (holding.has(child)) walk(child)
      else outside.push(child)
    }
  }
  walk(root)

  for (const node of outside) {
    const count = (page.counts.get(node) ?? 0) + 1
    page.counts.set(node, count)
    if (count > 1) continue
    if (isSet(environment.getAttribute(node, mark.name))) page.kept.add(node)
    else environment.setAttribute(node, mark.name, mark.value)
  }
  let released = false
  return () => {
    if (released) return
    released = true
    for (const node of outside) {
      const count = (page.counts.get(node) ?? 0) - 1
      if (count > 0) {
        page.counts.set(node, count)
        continue
      }
      page.counts.delete(node)
      if (!page.kept.delete(node)) {
        environment.setAttribute(node, mark.name, null)
      }
    }
  }
}
