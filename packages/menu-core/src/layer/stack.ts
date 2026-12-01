/** What the stack needs of a layer. */
export interface StackedLayer<N> {
  /** The layer it was opened from, if any. */
  readonly parent: StackedLayer<N> | null
  /** Whether `target` is inside the layer's own elements. */
  containsOwn(target: N | null): boolean
  /** The stack changed: the layer may have become topmost, or stopped being it. */
  restack(): void
}

/**
 * The open layers of one page, in the order they opened: the last is the
 * topmost. A layer opened from inside another (a submenu, a select in a
 * menu's popup) is its child: what's inside the child is inside the parent.
 */
export class LayerStack<N> {
  readonly #open: StackedLayer<N>[] = []
  readonly #consumed = new WeakSet<object>()

  /**
   * Adds an opened layer on top, or under the layers nested in it that
   * opened first (a UI framework opens children before their parent).
   */
  push(layer: StackedLayer<N>): void {
    if (this.#open.includes(layer)) return
    const child = this.#open.findIndex((other) => this.nests(other, layer))
    if (child === -1) this.#open.push(layer)
    else this.#open.splice(child, 0, layer)
    this.#restack()
  }

  remove(layer: StackedLayer<N>): void {
    const index = this.#open.indexOf(layer)
    if (index === -1) return
    this.#open.splice(index, 1)
    layer.restack()
    this.#restack()
  }

  topmost(): StackedLayer<N> | null {
    return this.#open.at(-1) ?? null
  }

  /**
   * The innermost open layer holding `target`: the latest opened, of those
   * whose own elements hold it. A layer opened from `target` nests in it.
   */
  holding(target: N | null): StackedLayer<N> | null {
    if (target === null) return null
    for (let index = this.#open.length - 1; index >= 0; index--) {
      const layer = this.#open[index]!
      if (layer.containsOwn(target)) return layer
    }
    return null
  }

  /** Whether `target` is inside `layer`, or inside an open layer nested in it. */
  contains(layer: StackedLayer<N>, target: N | null): boolean {
    if (layer.containsOwn(target)) return true
    return this.#open.some(
      (other) => other.parent === layer && this.contains(other, target),
    )
  }

  /**
   * Takes `event` for one layer: true the first time, false once a layer has
   * taken it, so one key closes one layer.
   */
  consume(event: unknown): boolean {
    if (typeof event !== 'object' || event === null) return true
    if (this.#consumed.has(event)) return false
    this.#consumed.add(event)
    return true
  }

  /** The open layers nested in `layer`, at any depth. */
  nestedIn(layer: StackedLayer<N>): StackedLayer<N>[] {
    return this.#open.filter((other) => this.nests(other, layer))
  }

  /** Whether `layer` is nested in `ancestor`, at any depth. */
  nests(layer: StackedLayer<N>, ancestor: StackedLayer<N>): boolean {
    for (let parent = layer.parent; parent; parent = parent.parent) {
      if (parent === ancestor) return true
    }
    return false
  }

  #restack(): void {
    for (const layer of [...this.#open]) layer.restack()
  }
}

const stacks = /* @__PURE__ */ new WeakMap<object, LayerStack<unknown>>()

/** The stack of the page `scope` stands for (an environment's `scope`). */
export function layerStackOf<N>(scope: object): LayerStack<N> {
  let stack = stacks.get(scope)
  if (!stack) {
    stack = new LayerStack<unknown>()
    stacks.set(scope, stack)
  }
  return stack as LayerStack<N>
}
