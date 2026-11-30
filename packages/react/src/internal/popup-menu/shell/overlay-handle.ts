'use client'

import { createChangeEventDetails, REASONS } from '@bazza-ui/menu-core'
import * as React from 'react'
import {
  type OverlayOpenChangeDetails,
  OverlayRootStore,
} from './overlay-root.js'

// ============================================================================
// A popover's handle (UI-783), as Base UI's `Popover.createHandle()` (its
// `PopoverHandle` and `BasePopupHandle`, Base UI 1.8.0): it ties a root to
// triggers rendered anywhere, outside the root's React tree too, and opens
// and closes it imperatively. Members wrap `createOverlayHandle` as their
// own `createHandle` as they switch (UI-774 on).
// ============================================================================

const NOOP = () => {}

/**
 * The store a handle gives its triggers while no root is attached, as Base
 * UI's null store: it reads as a closed popover, and nothing changes it.
 * Its triggers register in its map all the same, and move to a root's
 * store once one attaches.
 */
class InertOverlayRootStore extends OverlayRootStore {
  override setState(): void {}
  override update(): void {}
  override set(): void {}
  override notifyAll(): void {}
  // Asked of nothing (a detached trigger's press while no root is there):
  // canceled, as nothing hears it
  override requestOpenChange(
    _open: boolean,
    reason: string,
    event?: Event,
    trigger?: Element,
  ): OverlayOpenChangeDetails {
    const details = createChangeEventDetails(reason, event, trigger)
    details.cancel()
    return details
  }
}

/**
 * Ties a popover root to triggers rendered anywhere (`handle` on both), and
 * opens and closes it imperatively. Its methods act on the root attached
 * to it, the newest of those mounted; while none is, they're ignored.
 */
export class OverlayHandle<Payload = unknown> {
  /** The payload its triggers give, for its type alone. */
  declare readonly payloadType?: Payload
  readonly #fallback: OverlayRootStore = new InertOverlayRootStore(false, false)
  /** The roots attached to it, in the order they attached. */
  readonly #attached: OverlayRootStore[] = []
  #active: OverlayRootStore | null = null
  readonly #listeners = new Set<() => void>()

  /**
   * The store its triggers read: the attached root's, else its stand-in.
   * @internal
   */
  get store(): OverlayRootStore {
    return this.#active ?? this.#fallback
  }

  /** Its stand-in, for rendering on the server. @internal */
  get serverStore(): OverlayRootStore {
    return this.#fallback
  }

  /** Tells `listener` of each change of `store`. @internal */
  subscribeStore(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  /**
   * Attaches a root's store: it's the one in control until it detaches,
   * when the root attached before it, still mounted, takes over. @internal
   */
  attachStore(store: OverlayRootStore): () => void {
    this.#attached.push(store)
    this.#setActive(store)
    return () => {
      const index = this.#attached.lastIndexOf(store)
      if (index !== -1) this.#attached.splice(index, 1)
      this.#setActive(this.#attached.at(-1) ?? null)
    }
  }

  #setActive(store: OverlayRootStore | null): void {
    if (this.#active === store) return
    this.#active = store
    for (const listener of [...this.#listeners]) listener()
  }

  /**
   * Opens the popover from the trigger with `triggerId` (its `id`), as an
   * `imperative-action`. Throws when no trigger has that id: the popover
   * opens against a trigger. With no id (`''`), it opens from no trigger.
   * Call it from a handler or an effect.
   */
  open(triggerId: string): void {
    const store = this.#active
    if (!store) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(
          'OverlayHandle.open() was called while no root using this handle is mounted. The call was ignored.',
        )
      }
      return
    }
    // A trigger still registered where it was (the root attaching in this
    // commit, before its triggers move) is found there
    // No id (an empty one) opens it from no trigger, as Base UI's
    let trigger: Element | undefined
    if (triggerId) {
      for (let index = this.#attached.length - 1; index >= 0; index--) {
        trigger ??= this.#attached[index]?.context.triggers.get(triggerId)
      }
      trigger ??= this.#fallback.context.triggers.get(triggerId)
    }
    if (triggerId && !trigger) {
      throw new Error(
        `OverlayHandle.open() was called with the trigger id "${triggerId}", but no trigger with that id has this handle.`,
      )
    }
    store.requestOpenChange(true, REASONS.imperativeAction, undefined, trigger)
  }

  /** Closes the popover (`imperative-action`). */
  close(): void {
    const store = this.#active
    if (!store) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(
          'OverlayHandle.close() was called while no root using this handle is mounted. The call was ignored.',
        )
      }
      return
    }
    store.requestOpenChange(false, REASONS.imperativeAction)
  }

  /** Whether the popover is open: `false` while no root is attached. */
  get isOpen(): boolean {
    return this.#active?.state.open ?? false
  }
}

/** A handle for a popover root and its triggers, typed by their payload. */
export function createOverlayHandle<
  Payload = unknown,
>(): OverlayHandle<Payload> {
  return new OverlayHandle<Payload>()
}

/**
 * The store `handle` gives its triggers now, following it as roots attach
 * and detach; `undefined` without a handle.
 */
export function useOverlayHandleStore(
  handle: OverlayHandle<unknown> | undefined,
): OverlayRootStore | undefined {
  const subscribe = React.useCallback(
    (listener: () => void) => handle?.subscribeStore(listener) ?? NOOP,
    [handle],
  )
  return React.useSyncExternalStore(
    subscribe,
    () => handle?.store,
    () => handle?.serverStore,
  )
}
