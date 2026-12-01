'use client'

import { createChangeEventDetails } from '@bazza-ui/menu-core'
import * as React from 'react'
import type { OverlayHandle } from './overlay-handle.js'
import {
  type OverlayOpenChangeDetails,
  OverlayRootStore,
} from './overlay-root.js'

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

/** A handle's stand-in store, made when the handle first reads it. */
export function createInertOverlayRootStore(): OverlayRootStore {
  return new InertOverlayRootStore(false, false)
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
