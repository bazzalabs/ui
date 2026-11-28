'use client'

import * as React from 'react'
import type { SubpageContextValue } from '../contexts/subpage-context.js'
import {
  type MenuSurfaceTier,
  useMaybeMenuSurfaceTier,
} from '../contexts/surface-tier-context.js'
import {
  type SubpagePlace,
  selectPageActive,
  selectPageClosesRoot,
  selectPageParentSurfaceId,
} from '../store/subpage-stack.js'
import { useMaybeStore } from './use-maybe-store.js'

/**
 * The subpage a level is in (`tier.page`), as the published
 * `SubpageContext` carries it, read from its popup's subpages in the menu
 * tree: `null` outside any subpage. Whether Escape on it closes the menu
 * tree is the page's as registered.
 */
export function useTierSubpage(
  tier: MenuSurfaceTier | null,
): SubpageContextValue | null {
  const page = tier?.page ?? null
  const tree = page?.tree ?? null
  const isActive = useMaybeStore(
    tree,
    selectPageActive,
    false,
    page as SubpagePlace,
  )
  const parentSurfaceId = useMaybeStore(
    tree,
    selectPageParentSurfaceId,
    null,
    page as SubpagePlace,
  )
  const closeRootOnEsc = useMaybeStore(
    tree,
    selectPageClosesRoot,
    false,
    page as SubpagePlace,
  )
  return React.useMemo(
    () => page && subpageValue(page, parentSurfaceId, isActive, closeRootOnEsc),
    [page, parentSurfaceId, isActive, closeRootOnEsc],
  )
}

function subpageValue(
  page: SubpagePlace,
  parentSurfaceId: string | null,
  isActive: boolean,
  closeRootOnEsc: boolean,
): SubpageContextValue {
  return {
    pageId: page.pageId,
    surfaceId: page.surfaceId,
    parentSurfaceId,
    isActive,
    closeRootOnEsc,
    goBack: () => page.tree.goBack(page.popupId),
  }
}

/**
 * The subpage the level a part renders in is in (`tier.page`). Throws
 * outside any, as the published `SubpageContext`'s hook did.
 */
export function useTierPage(): {
  tier: MenuSurfaceTier
  page: SubpagePlace
} {
  const tier = useMaybeMenuSurfaceTier()
  if (!tier?.page) {
    throw new Error(
      'Subpage components must be used within a PopupMenu.Subpage',
    )
  }
  return { tier, page: tier.page }
}

/**
 * Goes back one page from `page`, and hands focus to the surface below it:
 * returns whether it navigated.
 */
export function goBackFrom(
  page: SubpagePlace,
  focusOwner: { setOwnerId(id: string): void },
): boolean {
  const parentSurfaceId = page.tree.select('pageParentSurfaceId', page)
  const didGoBack = page.tree.goBack(page.popupId)
  if (didGoBack && parentSurfaceId) focusOwner.setOwnerId(parentSurfaceId)
  return didGoBack
}
