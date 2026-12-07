'use client'

import * as React from 'react'
import {
  type ListboxState,
  type ListboxStore,
  type RowSubscription,
  rekeyRow,
  subscribeRow,
} from '../store/ListboxStore.js'

/**
 * A row's key selector, read through the row's subscription
 * (`subscribeRow`), as `useStore(store, selector, a1, a2)` reads it through
 * the store's: a highlight move reaches only the rows it moves from and to,
 * so `selector` may read the highlight only by comparing it with
 * `highlightKey` (`null` when it doesn't read it). A new `highlightKey`
 * moves the subscription, from a layout effect, without subscribing again
 * (a row that infers its value from its text gets its key after its first
 * render).
 */
export function useRowState<A1, A2, Value>(
  store: ListboxStore,
  highlightKey: string | null,
  selector: (state: ListboxState, a1: A1, a2: A2) => Value,
  a1: A1,
  a2: A2,
): Value {
  const keyRef = React.useRef(highlightKey)
  const rowRef = React.useRef<RowSubscription | null>(null)
  const subscribe = React.useCallback(
    (listener: () => void) => {
      const row: RowSubscription = { listener, key: keyRef.current }
      rowRef.current = row
      const unsubscribe = subscribeRow(store, row)
      return () => {
        unsubscribe()
        if (rowRef.current === row) rowRef.current = null
      }
    },
    [store],
  )
  React.useLayoutEffect(() => {
    keyRef.current = highlightKey
    const row = rowRef.current
    if (row) rekeyRow(store, row, highlightKey)
  }, [store, highlightKey])
  const get = React.useCallback(
    () => selector(store.state, a1, a2),
    [store, selector, a1, a2],
  )
  return React.useSyncExternalStore(subscribe, get, get)
}
