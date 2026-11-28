'use client'

import { Store } from '@base-ui/utils/store'
import * as React from 'react'
import {
  EnclosingSurfaceContext,
  ListboxSurfaceTier,
  SurfaceTierContext,
} from '../../listbox/contexts/surface-tier-context.js'
import type { ListboxStore } from '../../listbox/store/ListboxStore.js'
import type { CheckboxSelectionStore } from '../store/CheckboxSelectionStore.js'
import type { MenuTreeStore } from '../store/MenuTreeStore.js'
import type { SubpagePlace } from '../store/subpage-stack.js'
import type { SubmenuHandle } from './submenu-context.js'

// ============================================================================
// Surface Tier
// ============================================================================

/**
 * What one surface's store shares with the parts that render for it, apart
 * from its published contexts (see "Tier contexts" in packages/react/AGENTS.md).
 * One per surface store, made where the store is (`PopupMenuProviders` for a
 * root, `PopupMenu.SubmenuRoot`, `PopupMenu.Subpage`) and provided above the
 * level's trigger, positioner and popup (`SurfaceTierContext`), and again
 * by its Surface around its content (`EnclosingSurfaceContext`). Every
 * field is set when it's made and never changes; what
 * changes is read through store selectors (the checkbox selection, made
 * later, through its own small store). The level's settings, which change
 * with its props, aren't on the tier: they ride a context of their own
 * (`SurfaceSettingsContext`), rendered with the level.
 *
 * A part reads its level's tier for what the level shares (its depth, its
 * submenu, whether it's disabled), and the tier of the Surface it's mounted
 * in for what the surface shares (its store, its id, its rows' width
 * queue, its checkbox selection). The two differ for a submenu's trigger
 * and anything beside it in its `Submenu`: they're in the submenu's level,
 * and mounted in the surface above.
 */
export class MenuSurfaceTier extends ListboxSurfaceTier {
  /** The tier around this one: the parent surface's, or an outer menu's. */
  declare readonly parent: MenuSurfaceTier | null
  /**
   * The submenu the surface opens in: its own, or the one around it (a
   * subpage of a submenu shares its submenu, as the root of a menu nested
   * in a submenu does).
   */
  readonly submenu: SubmenuHandle | null
  /** The surface element, set by its Surface's ref. */
  readonly surfaceRef: { current: HTMLElement | null } = { current: null }
  /**
   * Range and drag selection over the surface's checkbox rows, in a small
   * store of its own: `null` until the surface's first checkbox row makes it
   * (`ensureCheckboxSelection`, from an effect or a handler, never while
   * rendering), so a surface with no checkbox rows never builds it and a
   * member with no checkbox parts doesn't ship it. Parts that read it
   * subscribe (`useMaybeCheckboxSelection`), so they hear when it's made, or
   * read it in their handlers (`useCheckboxSelectionSlot`).
   * The Surface claims it (`claim`) once it's there, which starts it fresh
   * for a new Surface, as a store made per Surface did.
   */
  readonly selection: CheckboxSelectionSlot = new Store({
    current: null as CheckboxSelectionStore | null,
  })

  /**
   * Whether the level itself is disabled, as last committed (read from a ref
   * an insertion effect writes): the root's `disabled`, or a submenu's own
   * (its prop or its actions'). A subpage has none of its own.
   */
  readonly isOwnDisabled: () => boolean
  /** Whether this is a menu root's tier, where a level's `disabled` ends. */
  readonly isRoot: boolean

  /** The menu tree the level is in: its root's. */
  readonly tree: MenuTreeStore
  /**
   * The popup whose subpages the level's pages are in, by its surface id:
   * the level's own for a root or a submenu, its popup's for a subpage. Its
   * stack is in `tree` (`MenuTreeStore.registerPage`).
   */
  readonly popupId: string
  /**
   * The subpage the level is in: a subpage's own, or the one around it for
   * a level inside one (a submenu or a menu nested in its content), as the
   * published `SubpageContext` reaches them; `null` outside any.
   */
  readonly page: SubpagePlace | null

  constructor(
    store: ListboxStore,
    parent: MenuSurfaceTier | null,
    depth: number,
    surfaceId: string,
    options: {
      submenu?: SubmenuHandle
      isOwnDisabled?: () => boolean
      isRoot?: boolean
      /** A root's tree; a submenu's and a subpage's are their parent's. */
      tree?: MenuTreeStore
      /** A subpage's page id: the level is that page of its parent's popup. */
      pageId?: string
    } = {},
  ) {
    super(store, parent, depth, surfaceId)
    this.submenu = options.submenu ?? parent?.submenu ?? null
    this.isOwnDisabled = options.isOwnDisabled ?? (() => false)
    this.isRoot = options.isRoot ?? false
    const tree = options.tree ?? parent?.tree
    if (!tree) throw new Error('A menu surface tier needs a menu tree')
    this.tree = tree
    if (options.pageId !== undefined && parent) {
      this.popupId = parent.popupId
      this.page = {
        tree,
        popupId: parent.popupId,
        pageId: options.pageId,
        surfaceId,
      }
    } else {
      this.popupId = surfaceId
      this.page = parent?.page ?? null
    }
  }
}

/**
 * Whether the level `tier` is in is disabled, as last committed: its own or
 * any level's above it in the same menu tree, up to its root (a root nested
 * in another menu's content doesn't read the outer one's). What a gate reads
 * when a change is asked, at any depth, in the commit that changes it too.
 */
export function isLevelDisabled(tier: MenuSurfaceTier | null): boolean {
  for (let current = tier; current; current = current.parent) {
    if (current.isOwnDisabled()) return true
    if (current.isRoot) return false
  }
  return false
}

/** Where a surface tier holds its checkbox selection, once it's made. */
export type CheckboxSelectionSlot = Store<{
  current: CheckboxSelectionStore | null
}>

export { EnclosingSurfaceContext, SurfaceTierContext }

export function useMaybeMenuSurfaceTier(): MenuSurfaceTier | null {
  const tier = React.useContext(SurfaceTierContext)
  return tier instanceof MenuSurfaceTier ? tier : null
}

const OUTSIDE_A_MENU = {
  menu: 'PopupMenu components must be used within a PopupMenu.Root or ContextMenu.Root',
  listbox: 'Listbox components must be used within a Listbox provider',
}

/**
 * The menu tier of the level a part renders in. Throws outside a menu,
 * with the message of the published context the part read before (`menu`
 * for `PopupMenuContext`, `listbox` for `ListboxContext`).
 */
export function useMenuSurfaceTier(
  outside: keyof typeof OUTSIDE_A_MENU = 'menu',
): MenuSurfaceTier {
  const tier = useMaybeMenuSurfaceTier()
  if (!tier) throw new Error(OUTSIDE_A_MENU[outside])
  return tier
}

/**
 * The menu tier of the `Surface` a part is mounted in: `null` outside a
 * Surface.
 */
export function useMaybeMenuEnclosingSurface(): MenuSurfaceTier | null {
  const tier = React.useContext(EnclosingSurfaceContext)
  return tier instanceof MenuSurfaceTier ? tier : null
}

/** The menu tier of the `Surface` a part is mounted in. Throws outside one. */
export function useMenuEnclosingSurface(): MenuSurfaceTier {
  const tier = useMaybeMenuEnclosingSurface()
  if (!tier) {
    throw new Error('Listbox components must be used within a Surface provider')
  }
  return tier
}
