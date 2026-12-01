import type { ListboxStore } from '../../listbox/index.js'

// Which menu levels run on our own layer (UI-774), by their surface store:
// the member root's own outside-press listener leaves their presses to the
// layer. Its own module, so the root's hook reads it without the shell.

const onOwnLayer = /* @__PURE__ */ new WeakSet<ListboxStore>()

/** Marks `store`'s level as on our own layer, until the returned unmark. */
export function markOwnLayer(store: ListboxStore): () => void {
  onOwnLayer.add(store)
  return () => {
    onOwnLayer.delete(store)
  }
}

/**
 * Whether the level whose surface store is `store` runs on our own layer:
 * its root's listener then leaves presses outside the tree to the layer.
 */
export function isOnOwnLayer(store: ListboxStore): boolean {
  return onOwnLayer.has(store)
}
