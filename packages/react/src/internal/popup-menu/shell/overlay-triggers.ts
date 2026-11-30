'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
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
 * while the popup is mounted from it, as Base UI's trigger does:
 * - registering, it's the active trigger's element if its id is the
 *   active one's, or claims the open popup if it has none;
 * - while the popup is mounted from it, its element and its `payload` are
 *   the root's.
 *
 * Its hover settings (`openOnHover`, `disabled`, `closeDelay`), which Base
 * UI's forwards too, are its own in its root's hover controller already
 * (`useTriggerHover`), read there for the trigger the popup is open from.
 * Returns whether the popup is mounted from it.
 */
export function useTriggerData(
  store: OverlayRootStore,
  id: string,
  element: Element | null,
  payload: unknown,
): boolean {
  const mountedHere = store.useState('isMountedByTrigger', id)
  // Its payload is forwarded below, while the popup is mounted from it
  useIsoLayoutEffect(() => {
    if (!element) return undefined
    const { triggers } = store.context
    triggers.set(id, element)
    syncTriggerCount(store)
    const { open } = store.state
    const activeId = store.select('activeTriggerId')
    if (activeId === id) {
      store.update({
        triggerElement: element,
        ...(open ? { payload } : null),
      } as Pick<OverlayRootState, 'triggerElement' | 'payload'>)
    } else if (activeId == null && open) {
      // Open with no trigger yet: the first to register claims it
      store.update({ ownTriggerId: id, triggerElement: element, payload })
    }
    return () => {
      if (triggers.get(id) === element) {
        triggers.delete(id)
        syncTriggerCount(store)
      }
    }
  }, [store, id, element])

  useIsoLayoutEffect(() => {
    if (!mountedHere) return
    store.update({ triggerElement: element, payload } as Pick<
      OverlayRootState,
      'triggerElement' | 'payload'
    >)
  }, [mountedHere, store, element, payload])
  return mountedHere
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
