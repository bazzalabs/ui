'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useStableCallback } from '@base-ui/utils/useStableCallback'
import * as React from 'react'
import type { OverlayRootState, OverlayRootStore } from './overlay-root.js'

// ============================================================================
// A popover root's triggers (UI-782), as Base UI's popup store utilities
// keep them (`useTriggerRegistration`, `useTriggerDataForwarding`,
// `useImplicitActiveTrigger`, Base UI 1.8.0): registered by id, the active
// one's element and payload forwarded to the root, and the root's active
// trigger kept in step with them while it's open.
// ============================================================================

/** Counts the triggers while open, for the only trigger's `aria-controls`. */
function syncTriggerCount(store: OverlayRootStore): void {
  const count = store.context.triggers.size
  if (store.state.open && store.state.triggerCount !== count) {
    store.set('triggerCount', count)
  }
}

/**
 * A trigger's registration with its root by `id`, and what it forwards
 * while the popup is mounted from it, as Base UI's trigger does
 * (`useTriggerRegistration`, `useTriggerDataForwarding`):
 * - its element registers as it's attached (the returned ref callback,
 *   stable), in the commit it mounts in, before any layout effect: a
 *   handle's `open(id)` from one finds it. As it registers, it's the active
 *   trigger's element if its id is the active one's, or claims the open
 *   popup if it has none;
 * - a layout effect moves the registration when its store or its id
 *   changes (a handle's root attaching or detaching);
 * - while the popup is mounted from it, its element and its `payload` are
 *   the root's.
 *
 * Its hover settings (`openOnHover`, `disabled`, `closeDelay`), which Base
 * UI's forwards too, are its own in its root's hover controller already
 * (`useTriggerHover`), read there for the trigger the popup is open from.
 */
export function useTriggerData(
  store: OverlayRootStore,
  id: string,
  payload: unknown,
): {
  /** Its element's ref callback. */
  readonly ref: (element: Element | null) => void
  /** Whether the popup is mounted from it. */
  readonly mountedHere: boolean
} {
  const mountedHere = store.useState('isMountedByTrigger', id)
  /** Where its element is registered, as `(store, id, element)`. */
  const registration = React.useRef<{
    store: OverlayRootStore
    id: string
    element: Element
  } | null>(null)
  const element = React.useRef<Element | null>(null)

  // Stable, reading the committed render's store, id and payload (Base UI's
  // `useStableCallback`, updated as the render commits, before refs attach)
  const ref = useStableCallback((next: Element | null) => {
    element.current = next
    const current = registration.current
    if (current) {
      // Registered where it belongs already
      if (
        current.element === next &&
        current.store === store &&
        current.id === id
      ) {
        return
      }
      registration.current = null
      const { triggers } = current.store.context
      // Another trigger of the same id may have taken it since
      if (triggers.get(current.id) === current.element) {
        triggers.delete(current.id)
        syncTriggerCount(current.store)
      }
    }
    if (!next) return
    registration.current = { store, id, element: next }
    store.context.triggers.set(id, next)
    syncTriggerCount(store)
    const { open } = store.state
    const activeId = store.select('activeTriggerId')
    if (activeId === id) {
      store.update({
        triggerElement: next,
        ...(open ? { payload } : null),
      } as Pick<OverlayRootState, 'triggerElement' | 'payload'>)
    } else if (activeId == null && open) {
      // Open with no trigger yet: the first to register claims it
      store.update({ ownTriggerId: id, triggerElement: next, payload })
    }
  })

  // Moves the registration to its store and id now; gone as it unmounts
  useIsoLayoutEffect(() => {
    ref(element.current)
    return () => {
      const current = registration.current
      if (!current) return
      registration.current = null
      const { triggers } = current.store.context
      if (triggers.get(current.id) === current.element) {
        triggers.delete(current.id)
        syncTriggerCount(current.store)
      }
    }
  }, [ref, store, id])

  useIsoLayoutEffect(() => {
    if (!mountedHere) return
    store.update({ triggerElement: element.current, payload } as Pick<
      OverlayRootState,
      'triggerElement' | 'payload'
    >)
  }, [mountedHere, store, payload])
  return { ref, mountedHere }
}

/**
 * Keeps the root's active trigger in step with its registered triggers
 * while it's open, as Base UI's `useImplicitActiveTrigger` (without
 * `closeOnActiveTriggerUnmount`, as Base UI's popover has it):
 * - open from no trigger with exactly one registered, it's that one's;
 * - the active id's element changing, it follows it;
 * - the active id gone but its element still registered under another id
 *   (a consumer's own DOM `id`), it takes that id;
 * - the active trigger unmounting, it stays the active one: the popup
 *   claims no other while it stays open.
 */
export function useImplicitActiveTrigger(store: OverlayRootStore): void {
  // Tells a trigger that unmounted from an active one not registered yet
  const resolvedId = React.useRef<string | null>(null)
  const open = store.useState('open')
  const triggerCount = store.useState('triggerCount')
  const activeTriggerId = store.useState('activeTriggerId')
  const activeElement = store.useState('triggerElement')
  useIsoLayoutEffect(() => {
    if (!open) {
      resolvedId.current = null
      if (store.state.triggerCount !== 0) store.set('triggerCount', 0)
      return
    }
    const { triggers } = store.context
    const count = triggers.size
    const updates: {
      triggerCount?: number
      ownTriggerId?: string
      triggerElement?: Element
    } = {}
    if (store.state.triggerCount !== count) updates.triggerCount = count
    const currentId = store.select('activeTriggerId')
    let lost = false
    if (currentId) {
      const element = triggers.get(currentId)
      if (!element) {
        for (const [id, registered] of triggers) {
          if (registered === store.state.triggerElement) {
            updates.ownTriggerId = id
            updates.triggerElement = registered
            resolvedId.current = id
            break
          }
        }
        if (updates.ownTriggerId === undefined) {
          if (resolvedId.current === currentId) lost = true
          else resolvedId.current = null
        }
      } else {
        resolvedId.current = currentId
        if (element !== store.state.triggerElement) {
          updates.triggerElement = element
        }
      }
    } else {
      resolvedId.current = null
    }
    if (!lost && !currentId && count === 1) {
      const only = triggers.entries().next()
      if (!only.done) {
        const [id, element] = only.value
        updates.ownTriggerId = id
        updates.triggerElement = element
        resolvedId.current = id
      }
    }
    if (
      updates.triggerCount !== undefined ||
      updates.ownTriggerId !== undefined ||
      updates.triggerElement !== undefined
    ) {
      store.update(updates as OverlayRootState)
    }
  }, [open, store, triggerCount, activeTriggerId, activeElement])
}
