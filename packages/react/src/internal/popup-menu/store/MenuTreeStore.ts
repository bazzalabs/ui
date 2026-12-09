'use client'

import { ReactStore } from '@base-ui/utils/store'
import {
  type CellRequestResult,
  createCell,
  ElementRegistry,
  EMPTY_LOADER_SCOPE_SNAPSHOT,
  LoaderManager,
  type LoaderScopeSnapshot,
  type OpenRequestResult,
} from '@bazza-ui/menu-core'
import { ListboxStore } from '../../listbox/index.js'
import {
  attachOpenOwner,
  type CloseCause,
  changeOpen,
  controlOpenCell,
  getOpenOwner,
  type OpenCell,
  type OpenRequest,
  requestStoreOpen,
} from '../../listbox/store/ListboxStore.js'
import type { PopupMenuDebugContextValue } from '../contexts/popup-menu-debug-context.js'
import type { RootRevealState } from '../data-first/async-coordinator.js'
import type {
  DataSurfaceContextValue,
  ResolvedNodesSlot,
} from '../data-first/context.js'
import type {
  AsyncLoaderConfig,
  AsyncLoaderResult,
  NodeDef,
} from '../data-first/types.js'
import type {
  PopupMenuOpenChangeEventDetails,
  PopupMenuOpenChangeReason,
} from '../events.js'
import type { MenuTreeResolver } from '../menu-tree/resolver.js'
import { isTriggerMove } from '../shell/trigger-move.js'
import { FocusOwnerStore } from './FocusOwnerStore.js'
import { OpenChainStore } from './OpenChainStore.js'
import {
  type PopupSubpages,
  type SubpageEntry,
  type SubpagesState,
  selectActiveSubpage,
  selectCanGoBack,
  selectPageActive,
  selectPageClosesRoot,
  selectPageParentSurfaceId,
  selectSubpages,
  selectSurfaceShows,
} from './subpage-stack.js'

// ============================================================================
// Types
// ============================================================================

/** The menu tree's loaders: every data surface's, by scope. */
export type TreeLoaderManager = LoaderManager<
  NodeDef[],
  AsyncLoaderResult<NodeDef[]>,
  AsyncLoaderConfig
>

/** One data surface's loaders, as the tree's `LoaderManager` holds them. */
export type LoaderScopeLoaders = LoaderScopeSnapshot<
  NodeDef[],
  AsyncLoaderResult<NodeDef[]>,
  AsyncLoaderConfig
>

/** What a graft reads of a data surface's loaders: their results and errors. */
export type LoaderResults = LoaderScopeLoaders['results']

/**
 * One data surface's loaders: what its coordinator
 * (`useAsyncMenuCoordinator`) reads. Replaced, never changed, on each update.
 */
export interface LoaderScope {
  /** Its loaders: the tree's `LoaderManager`'s snapshot of the scope. */
  loaders: LoaderScopeLoaders
  /**
   * The root content's reveal as its list last published it: whether the
   * root loader had settled once the list showed its rows (so `Empty` never
   * reads a settle before the rows it brings), and whether the surface holds
   * its rows back until then (`asyncContentReveal: 'block'`).
   */
  reveal: RootRevealState
}

/**
 * Applies a loader scope's results to the resolved tree; returns whether any
 * node's children changed. Registered by the scope's data list.
 */
export type Grafter = (results: LoaderResults) => boolean

export const EMPTY_LOADER_SCOPE: LoaderScope = {
  loaders: EMPTY_LOADER_SCOPE_SNAPSHOT,
  reveal: { settled: true, settledOnce: false, block: false },
}

/**
 * What a popup's data-first subpages come from, besides the tree's nodes
 * (`DataPopupContext` is derived from it). Kept until the popup unmounts.
 */
export interface PopupData {
  /** The popup's root data surface, while one is mounted. */
  surface?: DataSurfaceContextValue | null
  /** The content the popup's root list last resolved. */
  content?: NodeDef[]
  /** The root loader's rows the root list last resolved with it. */
  loaded?: readonly NodeDef[]
  /** The `asyncContent` config those rows came from. */
  loadedBy?: AsyncLoaderConfig
  /** A slot a consumer set with `setResolvedNodes`, in place of the tree's. */
  slot?: ResolvedNodesSlot | null
}

const EMPTY_POPUP: PopupData = {}

/** `object` with `changes`, or `object` itself when they change nothing. */
export function patch<T extends object>(object: T, changes: Partial<T>): T {
  for (const key in changes) {
    if (changes[key] !== object[key]) return { ...object, ...changes }
  }
  return object
}

export interface MenuTreeState {
  /**
   * The root's debug flags (development tools), synced from its `debug`
   * prop; `null` until its providers first sync them, which the tree tier's
   * `initialDebug` stands for until then (`usePopupMenuDebug`).
   */
  debug: PopupMenuDebugContextValue | null
  /** The root's `disabled` prop. */
  disabledProp: boolean
  /** Whether the root's actions disabled it (`setDisabled`). */
  disabledByActions: boolean
  /** Each data surface's loaders, by its scope id. */
  loaders: Readonly<Record<string, LoaderScope>>
  /** Each popup's data, by the popup's surface id. */
  popups: Readonly<Record<string, PopupData>>
  /** Each popup's subpages, by the popup's surface id (`subpage-stack.ts`). */
  subpages: SubpagesState
  /**
   * The resolved tree's version: it changes, in the same update, with every
   * graft or content change that alters a node's children.
   */
  version: number
  /**
   * The resolver's `reveals` as last published (`publishReveals`): how many
   * `getNodes` calls revealed a subpage or an async branch.
   */
  reveals: number
}

/** A data surface's loaders, by its scope id. */
export const selectLoaders = (
  state: Pick<MenuTreeState, 'loaders'>,
  scopeId: string,
): LoaderScope => state.loaders[scopeId] ?? EMPTY_LOADER_SCOPE

/** Whether the root ignores user interaction: its prop, or its actions. */
export const selectDisabled = (
  state: Pick<MenuTreeState, 'disabledProp' | 'disabledByActions'>,
) => state.disabledProp || state.disabledByActions

const selectors = {
  debug: (state: MenuTreeState) => state.debug,
  disabled: selectDisabled,
  disabledByActions: (state: MenuTreeState) => state.disabledByActions,
  loaders: selectLoaders,
  popup: (state: MenuTreeState, popupId: string) =>
    state.popups[popupId] ?? EMPTY_POPUP,
  subpages: selectSubpages,
  activeSubpage: selectActiveSubpage,
  canGoBack: selectCanGoBack,
  pageActive: selectPageActive,
  pageParentSurfaceId: selectPageParentSurfaceId,
  pageClosesRoot: selectPageClosesRoot,
  surfaceShows: selectSurfaceShows,
  version: (state: MenuTreeState) => state.version,
  reveals: (state: MenuTreeState) => state.reveals,
}

export interface MenuTreeOptions {
  /** The tree's resolver. */
  resolver: MenuTreeResolver
  /** The tree's open submenu chain. A new one when left out. */
  openChain?: OpenChainStore
  /** The tree's focus owner. A new one when left out. */
  focusOwner?: FocusOwnerStore
  /** The elements the tree renders, when another tree shares them. */
  elements?: ElementRegistry
  /** Whether the root starts open. */
  open?: boolean
  /** The root's first `disabled` prop. */
  disabled?: boolean
  /** Whether the root starts disabled by its actions (`defaultDisabled`). */
  defaultDisabled?: boolean
  /** The consumer's root `onOpenChange`; it may cancel the change. */
  onOpenChange?: (
    open: boolean,
    eventDetails: PopupMenuOpenChangeEventDetails,
  ) => void
  /**
   * Asks the root to open or close through its gate (`ask`). Kept for the
   * tree's lifetime, so pass one that stays the same and calls the latest.
   */
  ask?: MenuTreeStore['ask']
}

/** How `MenuTreeStore.ask` asks: see there. */
export interface RootAskOptions {
  /**
   * A close the engine makes (`closeAll`, a Combobox closing itself), which
   * goes through while the menu is disabled.
   */
  readonly engine?: boolean
  /** What the root's submenus are told when the root closes. */
  readonly cause?: CloseCause
  /** The trigger the change came from, for the consumer's details. */
  readonly trigger?: Element | undefined
  /**
   * An open popup asked to open from another trigger (`isTriggerMove`):
   * the root's `open` stays, and the consumer is told all the same.
   */
  readonly move?: boolean
}

/** How a surface the root closes with it is closed (`registerSurface`). */
export type TreeSurfaceSetOpen = (
  open: boolean,
  reason?: PopupMenuOpenChangeReason,
  event?: Event,
) => void

// ============================================================================
// Store
// ============================================================================

/**
 * What one menu tree shares: the root's open cell, its open submenu chain and
 * focus owner, the elements it renders, its resolver and its loaders' results,
 * and the root's settings (its debug flags and `disabled`) and own surfaces.
 * One per root, shared by its submenus. The open cell's mirrors (`open`,
 * `openProp`, `openMethod`) are the root surface's `ListboxStore` state
 * (`createRootStore`); each surface keeps the rest in its own store.
 *
 * A loader result reaches the resolved tree in the update that records it
 * (`updateLoaders`): the scope's grafter applies it, and `version` changes
 * with it, so every reader renders the new tree in one commit.
 */
export class MenuTreeStore extends ReactStore<
  MenuTreeState,
  Record<string, never>,
  typeof selectors
> {
  /** The open submenu surfaces, outermost first. */
  readonly openChain: OpenChainStore
  /** The surface that owns focus. */
  readonly focusOwner: FocusOwnerStore
  /** The single resolved node tree of this root. */
  readonly resolver: MenuTreeResolver
  /**
   * The elements the menu tree renders (see "Tree membership" in
   * packages/react/AGENTS.md). Its root sets the exempt elements.
   */
  readonly elements: ElementRegistry

  // The root's own submenus and subpages, closed when it closes
  // (`closeSurfaces`); each submenu closes its own.
  readonly #surfaces = new Set<{ depth: number; setOpen: TreeSurfaceSetOpen }>()
  readonly #onOpenChange: MenuTreeOptions['onOpenChange']
  readonly #grafters = new Map<string, Grafter>()
  // Each popup's registrants of each page id, the first one its page; and
  // the duplicate page ids it has warned of.
  readonly #pageRegistrants = new Map<string, Map<string, SubpageEntry[]>>()
  readonly #warnedPageIds = new Map<string, Set<string>>()
  // Each popup's registry's change count, and what listens to it.
  readonly #pageVersions = new Map<string, number>()
  readonly #pageListeners = new Map<string, Set<() => void>>()
  #loaderManager: TreeLoaderManager | undefined

  // The root's controlled open. The root surface's store mirrors it, written
  // in the same update: by `setOpen` and `control`.
  readonly #cells: { open: OpenCell }

  #root: ListboxStore | undefined

  constructor(options: MenuTreeOptions) {
    super(
      {
        debug: null,
        disabledProp: options.disabled ?? false,
        disabledByActions: options.defaultDisabled ?? false,
        loaders: {},
        popups: {},
        subpages: {},
        version: 0,
        reveals: 0,
      },
      {},
      selectors,
    )
    this.resolver = options.resolver
    this.openChain = options.openChain ?? new OpenChainStore()
    this.focusOwner = options.focusOwner ?? new FocusOwnerStore()
    this.elements = options.elements ?? new ElementRegistry()
    this.#onOpenChange = options.onOpenChange
    this.ask = options.ask
    this.#cells = {
      open: createCell<boolean, OpenRequest>(options.open ?? false),
    }
  }

  /**
   * The root surface's `ListboxStore`: its `setOpen` and `openProp` sync come
   * here, and its `open`, `openProp` and `openMethod` mirror this tree's cell.
   */
  createRootStore(): ListboxStore {
    const store = new ListboxStore({ open: this.#cells.open.internal })
    attachOpenOwner(store, this)
    this.#root = store
    return store
  }

  /**
   * Requests the root's open state. The consumer's `onOpenChange` runs first;
   * a canceled change, or one to a controlled value, leaves it as it is.
   */
  setOpen(open: boolean, reason?: PopupMenuOpenChangeReason, event?: Event) {
    this.requestOpen(open, reason, event)
  }

  /**
   * `setOpen`, past no gate, returning what became of it (`changeOpen`).
   * `cause` is what the root's submenus are told when the root closes
   * (`getCloseCause`); the request's reason and event when left out.
   */
  requestOpen(
    open: boolean,
    reason?: PopupMenuOpenChangeReason,
    event?: Event,
    cause?: CloseCause,
    trigger?: Element,
  ): CellRequestResult {
    if (!this.#root) return 'noop'
    return changeOpen(
      this.#root,
      this.#cells,
      this.#onOpenChange,
      open,
      reason,
      event,
      cause,
      trigger,
    )
  }

  /**
   * Asks the root to open or close through its gate (the close policy, then
   * `requestOpen`), and returns what became of it: what a root adapter
   * mirrors to Base UI's details. Set when the root makes the tree
   * (`usePopupMenuRoot`); unset on a tree made around stores a root was
   * given.
   */
  readonly ask:
    | ((
        open: boolean,
        reason: PopupMenuOpenChangeReason,
        event?: Event,
        options?: RootAskOptions,
      ) => OpenRequestResult)
    | undefined

  /** The root's open cell, with its pending request. */
  get openCell(): OpenCell {
    return this.#cells.open
  }

  /** Syncs the root's controlled `open` prop into the cell. */
  control(open: boolean | undefined) {
    if (this.#root) controlOpenCell(this.#root, this.#cells, open)
  }

  /** Clears the focus owner and the open chain: the tree closed. */
  clear() {
    this.focusOwner.clearOwner()
    this.openChain.clear()
  }

  /** Disables or enables the root, as its actions' `setDisabled` does. */
  setDisabled(disabled: boolean) {
    this.set('disabledByActions', disabled)
  }

  /**
   * Registers one of the root's own submenus or subpages, which close when
   * the root does (`closeSurfaces`). Returns its removal. Stable: it's handed
   * on as the root's `registerSurface`.
   */
  readonly registerSurface = (
    depth: number,
    setOpen: TreeSurfaceSetOpen,
  ): (() => void) => {
    const surface = { depth, setOpen }
    this.#surfaces.add(surface)
    return () => {
      this.#surfaces.delete(surface)
    }
  }

  /** Closes the root's own surfaces: the root closed, with `reason`. */
  closeSurfaces(reason: PopupMenuOpenChangeReason, event?: Event) {
    for (const surface of [...this.#surfaces]) {
      surface.setOpen(false, reason, event)
    }
  }

  /**
   * The tree's loaders, made when the first data surface starts one. Each
   * change to a scope reaches the tree's state in one update, with the graft
   * of its results (`updateLoaders`).
   */
  loaderManager(): TreeLoaderManager {
    if (!this.#loaderManager) {
      const manager: TreeLoaderManager = new LoaderManager()
      manager.subscribe((scopeId) => {
        const scope = this.state.loaders[scopeId]
        const loaders = manager.scope(scopeId)
        if (!scope && loaders === EMPTY_LOADER_SCOPE_SNAPSHOT) return
        this.updateLoaders(scopeId, (current) => patch(current, { loaders }))
      })
      this.#loaderManager = manager
    }
    return this.#loaderManager
  }

  /** A data surface's search changed: its loaders, if any, follow it. */
  setLoaderSearch(scopeId: string, search: string) {
    this.#loaderManager?.setSearch(scopeId, search)
  }

  /**
   * Updates one data surface's loaders with `recipe`, which returns the scope
   * unchanged when nothing changes. The scope's grafter applies new results
   * to the tree in the same update.
   */
  updateLoaders(scopeId: string, recipe: (scope: LoaderScope) => LoaderScope) {
    const current = this.select('loaders', scopeId)
    const next = recipe(current)
    if (next === current) return
    const { version } = this.state
    const grafted =
      next.loaders.results !== current.loaders.results &&
      this.#grafters.get(scopeId)?.(next.loaders.results)
    this.update({
      loaders: { ...this.state.loaders, [scopeId]: next },
      version: grafted ? version + 1 : version,
    })
  }

  /** Forgets a data surface's loaders: its surface unmounted. */
  dropLoaders(scopeId: string) {
    const { [scopeId]: dropped, ...loaders } = this.state.loaders
    if (dropped) this.set('loaders', loaders)
    this.#loaderManager?.drop(scopeId)
  }

  /** Sets how a data surface's results reach the tree; returns its removal. */
  setGrafter(scopeId: string, grafter: Grafter): () => void {
    this.#grafters.set(scopeId, grafter)
    return () => {
      if (this.#grafters.get(scopeId) === grafter)
        this.#grafters.delete(scopeId)
    }
  }

  /** Updates a popup's data, or forgets it (`null`): the popup unmounted. */
  updatePopup(popupId: string, changes: PopupData | null) {
    const { [popupId]: current = EMPTY_POPUP, ...popups } = this.state.popups
    const next = changes && patch(current, changes)
    // A popup with nothing set needs no entry (a surface unregistering after
    // its popup forgot it).
    if (
      next === current ||
      (current === EMPTY_POPUP && !Object.values(next ?? {}).some(Boolean))
    ) {
      return
    }
    this.set('popups', next ? { ...popups, [popupId]: next } : popups)
  }

  // ==========================================================================
  // Subpages
  // ==========================================================================

  #updateSubpages(popupId: string, changes: Partial<PopupSubpages>) {
    const current = this.select('subpages', popupId)
    this.set('subpages', {
      ...this.state.subpages,
      [popupId]: { ...current, ...changes },
    })
  }

  /**
   * A popup's page as registered: its first registrant, or `null` when it
   * has none. Read when asked, never subscribed to: the registry isn't
   * state, so registering or changing a page that isn't open copies
   * nothing and tells no one. State holds only the open pages' entries
   * (`PopupSubpages.pages`).
   */
  pageEntry(popupId: string, pageId: string): SubpageEntry | null {
    return this.#pageRegistrants.get(popupId)?.get(pageId)?.[0] ?? null
  }

  /**
   * Tells a popup's page listeners that its registry changed (a closed page
   * registered, was replaced or went), at once, as the tree's state did
   * before (UI-834). The registry isn't state, so it tells only them, never
   * every reader of the tree: a tree that registers thousands of closed
   * pages wakes one listener per popup for each, not every subscriber.
   */
  #pagesChanged(popupId: string) {
    this.#pageVersions.set(popupId, (this.#pageVersions.get(popupId) ?? 0) + 1)
    const listeners = this.#pageListeners.get(popupId)
    if (listeners) for (const listener of [...listeners]) listener()
  }

  /**
   * Listens to a popup's registry changing (`pagesVersion`), for what reads
   * its pages' entries as it renders (`pageEntry`): its subpage stack.
   */
  subscribePages(popupId: string, listener: () => void): () => void {
    let listeners = this.#pageListeners.get(popupId)
    if (!listeners) {
      listeners = new Set()
      this.#pageListeners.set(popupId, listeners)
    }
    const own = listeners
    own.add(listener)
    return () => {
      own.delete(listener)
      if (own.size === 0 && this.#pageListeners.get(popupId) === own) {
        this.#pageListeners.delete(popupId)
      }
    }
  }

  /** Counts a popup's registry's changes (`subscribePages`). */
  pagesVersion(popupId: string): number {
    return this.#pageVersions.get(popupId) ?? 0
  }

  /** Sets a popup's stack, with the entries of the pages in it. */
  #setStack(
    popupId: string,
    stack: readonly string[],
    changes: Partial<PopupSubpages> = {},
  ) {
    const pages = new Map<string, SubpageEntry>()
    for (const pageId of stack) {
      const entry = this.pageEntry(popupId, pageId)
      if (entry) pages.set(pageId, entry)
    }
    this.#updateSubpages(popupId, { ...changes, stack, pages })
  }

  /**
   * Registers a popup's page, and returns its removal. The first registrant
   * of a page id is its page (a later one is warned of once, in
   * development); when it goes, the next one takes its place, and when the
   * last one goes, the page leaves the popup's stack. A change to a page in
   * the stack changes state; a change to a closed page tells only the
   * popup's page listeners (`subscribePages`).
   */
  registerPage(popupId: string, pageId: string, entry: SubpageEntry) {
    let registrants = this.#pageRegistrants.get(popupId)
    if (!registrants) {
      registrants = new Map()
      this.#pageRegistrants.set(popupId, registrants)
    }
    const popupRegistrants = registrants
    const queue = popupRegistrants.get(pageId)
    if (queue) {
      let warned = this.#warnedPageIds.get(popupId)
      if (!warned) {
        warned = new Set()
        this.#warnedPageIds.set(popupId, warned)
      }
      if (process.env.NODE_ENV !== 'production' && !warned.has(pageId)) {
        warned.add(pageId)
        console.warn(
          `PopupMenu: page ID "${pageId}" is registered more than once in this popup. The first registration wins. Give each Subpage a unique pageId; data-first subpages use the node's Resolved ID.`,
        )
      }
      queue.push(entry)
    } else {
      // A page id with no registrant isn't in the stack: its last one
      // took it out as it went.
      popupRegistrants.set(pageId, [entry])
      this.#pagesChanged(popupId)
    }

    return () => {
      // The popup forgot its subpages (it unmounted) when this is gone too.
      if (this.#pageRegistrants.get(popupId) !== popupRegistrants) return
      const queue = popupRegistrants.get(pageId)
      const index = queue?.indexOf(entry) ?? -1
      if (!queue || index === -1) return
      queue.splice(index, 1)
      if (index !== 0) return
      if (queue.length === 0) popupRegistrants.delete(pageId)
      const { stack } = this.select('subpages', popupId)
      if (!stack.includes(pageId)) {
        this.#pagesChanged(popupId)
        return
      }
      this.#setStack(
        popupId,
        queue.length === 0 ? stack.filter((id) => id !== pageId) : stack,
      )
    }
  }

  /**
   * Opens a popup's page on top of its stack: not one it doesn't have, nor
   * the one open. Returns whether it navigated.
   */
  openPage(popupId: string, pageId: string): boolean {
    const { stack, navigations } = this.select('subpages', popupId)
    if (!this.pageEntry(popupId, pageId) || stack.at(-1) === pageId) {
      return false
    }
    this.#setStack(popupId, [...stack, pageId], {
      navigations: navigations + 1,
    })
    return true
  }

  /** Goes back one page in a popup. Returns whether it navigated. */
  goBack(popupId: string): boolean {
    const { stack, navigations } = this.select('subpages', popupId)
    if (stack.length === 0) return false
    this.#setStack(popupId, stack.slice(0, -1), {
      navigations: navigations + 1,
    })
    return true
  }

  /** Back to a popup's root surface: its close completed. */
  resetSubpages(popupId: string) {
    if (this.select('subpages', popupId).stack.length === 0) return
    this.#setStack(popupId, [])
  }

  /** Forgets a popup's subpages: it unmounted. */
  dropSubpages(popupId: string) {
    this.#pageRegistrants.delete(popupId)
    this.#warnedPageIds.delete(popupId)
    this.#pageVersions.delete(popupId)
    const { [popupId]: dropped, ...subpages } = this.state.subpages
    if (dropped) this.set('subpages', subpages)
  }

  /**
   * Tells the tree's readers that a list changed it while rendering (its
   * content resolved synchronously, ADR-0002).
   */
  publishResolved() {
    this.set('version', this.state.version + 1)
  }

  /**
   * Publishes the `getNodes` calls that revealed a subpage or an async
   * branch since the last one, with a new tree version, so the walks that
   * skipped their branches while unread (the subpage outlet, each list's
   * async branches) run again. A list's layout effect calls it for calls
   * its commit's renders made, before paint; the providers' reveal listener
   * in a microtask for any other. Nothing when there are none, so a branch
   * that holds neither costs no commit.
   */
  publishReveals() {
    const { reveals } = this.resolver
    if (reveals === this.state.reveals) return
    this.update({ reveals, version: this.state.version + 1 })
  }
}

/**
 * Asks the menu root whose surface store is `store` to open or close
 * through its gate (`MenuTreeStore.ask`), and returns what became of it. A
 * store with no menu tree around it is asked itself.
 */
export function askRootOpen(
  store: ListboxStore,
  open: boolean,
  reason: PopupMenuOpenChangeReason,
  event?: Event,
  options?: RootAskOptions,
): OpenRequestResult {
  const owner = getOpenOwner(store)
  if (owner instanceof MenuTreeStore && owner.ask) {
    return owner.ask(open, reason, event, options)
  }
  return requestStoreOpen(store, open, reason, event, options?.cause)
}

/** Base UI's details of an open change it started (a popover's, a dialog's). */
export interface BaseUIOpenChangeDetails {
  readonly reason: string
  readonly event: Event | undefined
  /** The trigger it came from (a detached one's too). */
  readonly trigger?: Element | undefined
  cancel(): void
}

/**
 * Cancels Base UI's details of a change it started that didn't go through:
 * the consumer canceled it, the close policy refused it, or the adapter
 * kept it from being asked (`null`). Base UI then skips what it does with
 * the change (its dismissal's side effects, such as `preventDefault()` on
 * Escape). A `noop` (nothing to change) and a change taken stay as they are.
 * The one rule for what Base UI is told: every adapter applies it, through
 * `askFromBaseUI` or, with a request of its own, directly.
 */
export function mirrorToBaseUI(
  result: OpenRequestResult | null,
  details: { cancel(): void },
): void {
  if (result === 'canceled' || result === 'refused' || result === null) {
    details.cancel()
  }
}

/**
 * A root adapter's Base UI `onOpenChange`: asks the root whose surface store
 * is `store` (`askRootOpen`), and tells Base UI what became of it
 * (`mirrorToBaseUI`).
 */
export function askFromBaseUI(
  store: ListboxStore,
  open: boolean,
  details: BaseUIOpenChangeDetails,
): void {
  mirrorToBaseUI(
    askRootOpen(
      store,
      open,
      details.reason as PopupMenuOpenChangeReason,
      details.event,
      { trigger: details.trigger, move: isTriggerMove(details) },
    ),
    details,
  )
}
