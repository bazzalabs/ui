'use client'

import * as React from 'react'
import type { ListboxStore } from '../../listbox/index.js'
import { useMaybeMenuTree } from '../contexts/menu-tree-context.js'
import type { SubpageStackContextValue } from '../contexts/subpage-stack-context.js'
import { createMenuTreeResolver } from '../menu-tree/resolver.js'
import { MenuTreeStore } from '../store/MenuTreeStore.js'

const SUBPAGE_NAVIGATING_MS = 140

export interface UseSubpageStackStateParams {
  /** Surface ID of the root surface (the popup's own surface). */
  surfaceId: string
  /** Listbox store; used to chain onPopupCloseComplete reset. Null-safe. */
  store: ListboxStore | null
}

export interface UseSubpageStackStateReturn {
  /** Context value provided to SubpageStackContext consumers. */
  subpageStackContextValue: SubpageStackContextValue
  /** Whether subpage navigation is in its transient animation window. */
  isSubpageNavigating: boolean
  /** Whether any subpage is currently open. */
  hasOpenSubpage: boolean
  /** Active subpage ID, or null when the root surface is active. */
  subpageId: string | null
  /** Ordered stack of open subpage IDs. */
  openSubpageIds: string[]
}

// A popup's subpages: its stack and pages live in the menu tree
// (`MenuTreeStore`, by the popup's surface id), which the engine's parts
// read through their tiers. This builds the published `SubpageStackContext`
// value from it, marks the popup navigating for a moment after each
// navigation, goes back to the root surface when the popup's close
// completes (`onPopupCloseComplete`), and forgets the popup's subpages when
// it unmounts. Outside a menu tree it keeps a tree of its own.

/**
 * Centralized subpage stack state for popup menu surfaces.
 */
export function useSubpageStackState(
  params: UseSubpageStackStateParams,
): UseSubpageStackStateReturn {
  const { surfaceId, store } = params

  const menuTree = useMaybeMenuTree()
  const ownTreeRef = React.useRef<MenuTreeStore | null>(null)
  if (!menuTree && !ownTreeRef.current) {
    ownTreeRef.current = new MenuTreeStore({
      resolver: createMenuTreeResolver(),
    })
  }
  const tree = menuTree ?? (ownTreeRef.current as MenuTreeStore)

  const subpages = tree.useState('subpages', surfaceId)
  // Its pages' entries are read as it renders (`getSurfaceId`, and through
  // it what its content renders): render again when they change.
  const subscribePages = React.useCallback(
    (listener: () => void) => tree.subscribePages(surfaceId, listener),
    [tree, surfaceId],
  )
  const getPagesVersion = React.useCallback(
    () => tree.pagesVersion(surfaceId),
    [tree, surfaceId],
  )
  React.useSyncExternalStore(subscribePages, getPagesVersion, getPagesVersion)

  // Navigating: for a moment after each navigation, marked as it happens
  // (in the update that navigates).
  const [isSubpageNavigating, setIsSubpageNavigating] = React.useState(false)
  const subpageNavigatingTimerRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null)

  const clearSubpageNavigatingTimer = React.useCallback(() => {
    if (subpageNavigatingTimerRef.current !== null) {
      clearTimeout(subpageNavigatingTimerRef.current)
      subpageNavigatingTimerRef.current = null
    }
  }, [])

  React.useLayoutEffect(() => {
    let navigations = tree.select('subpages', surfaceId).navigations
    const unsubscribe = tree.subscribe(() => {
      const next = tree.select('subpages', surfaceId).navigations
      if (next === navigations) return
      navigations = next
      setIsSubpageNavigating(true)
      clearSubpageNavigatingTimer()
      subpageNavigatingTimerRef.current = setTimeout(() => {
        subpageNavigatingTimerRef.current = null
        setIsSubpageNavigating(false)
      }, SUBPAGE_NAVIGATING_MS)
    })
    return () => {
      unsubscribe()
      clearSubpageNavigatingTimer()
    }
  }, [tree, surfaceId, clearSubpageNavigatingTimer])

  // The popup's subpages go when it does.
  React.useLayoutEffect(
    () => () => tree.dropSubpages(surfaceId),
    [tree, surfaceId],
  )

  React.useEffect(() => {
    if (!store) {
      return
    }

    const previous = store.context.onPopupCloseComplete
    const handlePopupCloseComplete = () => {
      previous?.()
      tree.resetSubpages(surfaceId)
      setIsSubpageNavigating(false)
      clearSubpageNavigatingTimer()
    }

    store.context.onPopupCloseComplete = handlePopupCloseComplete

    return () => {
      if (store.context.onPopupCloseComplete === handlePopupCloseComplete) {
        store.context.onPopupCloseComplete = previous
      }
      clearSubpageNavigatingTimer()
    }
  }, [store, tree, surfaceId, clearSubpageNavigatingTimer])

  const actions = React.useMemo(
    () => ({
      registerPage: (registration: {
        pageId: string
        surfaceId: string
        closeRootOnEsc: boolean
      }) =>
        tree.registerPage(surfaceId, registration.pageId, {
          surfaceId: registration.surfaceId,
          closeRootOnEsc: registration.closeRootOnEsc,
        }),
      openPage: (pageId: string) => tree.openPage(surfaceId, pageId),
      goBack: () => tree.goBack(surfaceId),
      getSurfaceId: (pageId: string) =>
        tree.pageEntry(surfaceId, pageId)?.surfaceId ?? null,
    }),
    [tree, surfaceId],
  )

  const subpageStack = subpages.stack as string[]
  const activePageId = subpageStack[subpageStack.length - 1] ?? null
  const activePageRegistration =
    activePageId === null ? undefined : subpages.pages.get(activePageId)
  const activeSurfaceId =
    activePageId === null
      ? surfaceId
      : (activePageRegistration?.surfaceId ?? surfaceId)
  const shouldCloseRootOnEsc =
    activePageId === null
      ? true
      : (activePageRegistration?.closeRootOnEsc ?? true)
  const canGoBack = subpageStack.length > 0
  const openSubpageIds = subpageStack
  const subpageId = openSubpageIds[openSubpageIds.length - 1] ?? null
  const hasOpenSubpage = subpageId !== null

  const subpageStackContextValue = React.useMemo(
    () => ({
      activePageId,
      rootSurfaceId: surfaceId,
      activeSurfaceId,
      canGoBack,
      shouldCloseRootOnEsc,
      stack: subpageStack,
      ...actions,
    }),
    [
      activePageId,
      surfaceId,
      activeSurfaceId,
      canGoBack,
      shouldCloseRootOnEsc,
      subpageStack,
      actions,
    ],
  )

  return {
    subpageStackContextValue,
    isSubpageNavigating,
    hasOpenSubpage,
    subpageId,
    openSubpageIds,
  }
}
