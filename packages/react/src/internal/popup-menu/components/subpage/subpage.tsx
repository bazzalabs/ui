'use client'

import * as React from 'react'
import { ListboxContextProvider, ListboxStore } from '../../../listbox/index.js'
import { useMaybeMenuTreeTier } from '../../contexts/menu-tree-context.js'
import { PopupMenuContext } from '../../contexts/popup-menu-context.js'
import { PopupSurfaceIdContext } from '../../contexts/popup-surface-id-context.js'
import { SubpageContext } from '../../contexts/subpage-context.js'
import { SubpageHostContext } from '../../contexts/subpage-host-context.js'
import {
  type MenuSurfaceSettings,
  useMaybeMenuSurfaceSettings,
} from '../../contexts/surface-settings-context.js'
import {
  MenuSurfaceTier,
  SurfaceTierContext,
  useMaybeMenuSurfaceTier,
} from '../../contexts/surface-tier-context.js'
import type { SubpagePlace } from '../../store/subpage-stack.js'

export interface PopupMenuSubpageProps {
  /** Unique page ID for stack navigation. */
  pageId: string
  /**
   * Whether pressing Escape in this page closes the entire menu tree.
   * When false (default), Escape navigates back one page. An inline menu
   * never closes, so its pages always go back on Escape.
   * @default false
   */
  closeRootOnEsc?: boolean
  children: React.ReactNode
}

/**
 * Groups all parts of a subpage.
 * Creates an isolated menu surface that renders in the same popup and
 * participates in push/pop page stack navigation.
 * Doesn't render its own HTML element.
 */
export function PopupMenuSubpage(props: PopupMenuSubpageProps) {
  const { pageId, children } = props

  // The page shares its popup's level: its depth and its settings.
  const parentTier = useMaybeMenuSurfaceTier()
  const parentSettings = useMaybeMenuSurfaceSettings()
  // An inline root never closes: Escape on its pages goes back a page.
  const inline = useMaybeMenuTreeTier()?.inline ?? false
  const closeRootOnEsc = (props.closeRootOnEsc ?? false) && !inline

  // A page renders in its popup: none outside one.
  const host = React.useContext(SubpageHostContext)
  if (host === null || !parentTier) {
    throw new Error('Subpage components must be used within a PopupMenu.Popup')
  }
  if (!parentSettings) {
    throw new Error('PopupMenu.Subpage must be used within PopupMenu.Popup')
  }

  // Surface ID used by this page's Surface/List/Input.
  const surfaceId = React.useId()

  // Where the page is: a page of its parent's popup, whose subpages are in
  // the menu tree.
  const { tree, popupId } = parentTier
  const page = React.useMemo(
    (): SubpagePlace => ({ tree, popupId, pageId, surfaceId }),
    [tree, popupId, pageId, surfaceId],
  )

  const isActive = tree.useState('pageActive', page)

  // The page's store, made as it first opens and kept from then on (its
  // search, its highlight). A page that never opens renders nothing, and
  // nothing renders inside a closed page, so until then it needs none.
  const storeRef = React.useRef<ListboxStore | null>(null)
  if (isActive && !storeRef.current) {
    storeRef.current = new ListboxStore({ open: false })
  }
  const store = storeRef.current

  // Register this page in the popup's page registry. Duplicate IDs: the
  // first registration wins (warned once in development); if it unmounts a
  // surviving duplicate is promoted by the registry.
  React.useEffect(
    () => tree.registerPage(popupId, pageId, { surfaceId, closeRootOnEsc }),
    [tree, popupId, pageId, surfaceId, closeRootOnEsc],
  )

  // Register with root closeAll tracking (a page with no store yet is
  // closed already).
  const parentDepth = parentTier.depth
  const { registerSurface } = parentSettings
  React.useEffect(() => {
    return registerSurface(parentDepth, (nextOpen) =>
      storeRef.current?.setOpen(nextOpen),
    )
  }, [registerSurface, parentDepth])

  if (!store) return null

  return (
    <OpenedSubpage
      store={store}
      page={page}
      parentTier={parentTier}
      parentSettings={parentSettings}
      isActive={isActive}
      closeRootOnEsc={closeRootOnEsc}
    >
      {children}
    </OpenedSubpage>
  )
}

/** A page that has opened: its level, and its children while it's open. */
function OpenedSubpage(props: {
  store: ListboxStore
  page: SubpagePlace
  parentTier: MenuSurfaceTier
  parentSettings: MenuSurfaceSettings
  isActive: boolean
  closeRootOnEsc: boolean
  children: React.ReactNode
}) {
  const {
    store,
    page,
    parentTier,
    parentSettings,
    isActive,
    closeRootOnEsc,
    children,
  } = props
  const { tree, popupId, pageId, surfaceId } = page

  // Parent popup open state.
  const parentOpen = parentTier.store.useState('open')

  // The page's surface tier: a page of its popup, whose subpages are in the
  // menu tree. The submenu around it stays its submenu, and its settings
  // are its popup's (`SurfaceSettingsContext` around it): none of its own.
  const surfaceTier = React.useMemo(
    () =>
      new MenuSurfaceTier(store, parentTier, parentTier.depth, surfaceId, {
        pageId,
      }),
    [store, parentTier, surfaceId, pageId],
  )

  // Sync this page's store open state with popup open + page activity.
  React.useEffect(() => {
    store.setOpen(parentOpen && isActive)
  }, [store, parentOpen, isActive])

  const parentSurfaceId = tree.useState('pageParentSurfaceId', page)
  const goBack = React.useCallback(() => tree.goBack(popupId), [tree, popupId])

  // The published subpage context.
  const subpageContextValue = React.useMemo(
    () => ({
      pageId,
      surfaceId,
      parentSurfaceId,
      isActive,
      closeRootOnEsc,
      goBack,
    }),
    [pageId, surfaceId, parentSurfaceId, isActive, closeRootOnEsc, goBack],
  )

  // The published contexts: the popup's level, with the page's store.
  const parentDepth = parentTier.depth
  const { closeAll, registerSurface, virtualization } = parentSettings
  const listboxContextValue = React.useMemo(
    () => ({
      store,
      depth: parentDepth,
      closeAll,
      registerSurface,
      virtualization,
    }),
    [store, parentDepth, closeAll, registerSurface, virtualization],
  )

  const popupMenuContextValue = React.useMemo(
    () => ({ store, depth: parentDepth, ...parentSettings }),
    [store, parentDepth, parentSettings],
  )

  return (
    <SubpageContext.Provider value={subpageContextValue}>
      <PopupSurfaceIdContext.Provider value={surfaceId}>
        <PopupMenuContext.Provider value={popupMenuContextValue}>
          <ListboxContextProvider.Provider value={listboxContextValue}>
            <SurfaceTierContext.Provider value={surfaceTier}>
              {isActive ? children : null}
            </SurfaceTierContext.Provider>
          </ListboxContextProvider.Provider>
        </PopupMenuContext.Provider>
      </PopupSurfaceIdContext.Provider>
    </SubpageContext.Provider>
  )
}

export namespace PopupMenuSubpage {
  export interface Props extends PopupMenuSubpageProps {}
}
