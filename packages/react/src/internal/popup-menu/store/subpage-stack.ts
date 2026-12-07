import type { MenuTreeStore } from './MenuTreeStore.js'

// ============================================================================
// A popup's subpages, as the menu tree holds them
// ============================================================================

/** A page a popup's subpage registered: its Surface's id, and its Escape rule. */
export interface SubpageEntry {
  readonly surfaceId: string
  /** Whether Escape on the page closes the whole menu tree. */
  readonly closeRootOnEsc: boolean
}

/** One popup's subpages: its stack of open pages and the pages it has. */
export interface PopupSubpages {
  /** Open page ids, bottom to top; empty while the popup's root surface shows. */
  readonly stack: readonly string[]
  /**
   * The entries of the pages in the stack: each one's first registrant
   * (`MenuTreeStore.registerPage`). A page that isn't open has none here:
   * the tree's registry isn't state (`MenuTreeStore.pageEntry`), so nothing
   * subscribes to a closed page.
   */
  readonly pages: ReadonlyMap<string, SubpageEntry>
  /** Counts navigations (`openPage`, `goBack`), which mark the popup navigating. */
  readonly navigations: number
}

export const EMPTY_SUBPAGES: PopupSubpages = {
  stack: [],
  pages: /* @__PURE__ */ new Map(),
  navigations: 0,
}

/**
 * Where a subpage is: its tree, its popup, its page id and its Surface's id.
 * A subpage's tier has its own; a level inside it (a submenu, a menu nested
 * in its content) has the same, as the published `SubpageContext` reaches
 * them.
 */
export interface SubpagePlace {
  readonly tree: MenuTreeStore
  readonly popupId: string
  readonly pageId: string
  readonly surfaceId: string
}

/** Each popup's subpages, by the popup's surface id. */
export type SubpagesState = Readonly<Record<string, PopupSubpages>>

interface WithSubpages {
  readonly subpages: SubpagesState
}

/** A popup's subpages: empty for a popup with none. */
export const selectSubpages = (
  state: WithSubpages,
  popupId: string,
): PopupSubpages => state.subpages[popupId] ?? EMPTY_SUBPAGES

/** The popup's open page: the top of its stack, or `null` at its root. */
export const selectActiveSubpage = (
  state: WithSubpages,
  popupId: string,
): string | null => selectSubpages(state, popupId).stack.at(-1) ?? null

/** Whether the popup has a page to go back from. */
export const selectCanGoBack = (state: WithSubpages, popupId: string) =>
  selectSubpages(state, popupId).stack.length > 0

/**
 * The Surface id of a page in a popup's stack, or `null` for one that isn't
 * there. A page that may be closed is read with `MenuTreeStore.pageEntry`.
 */
const selectOpenPageSurfaceId = (
  state: WithSubpages,
  popupId: string,
  pageId: string,
): string | null =>
  selectSubpages(state, popupId).pages.get(pageId)?.surfaceId ?? null

/** Whether `page` is its popup's open page, and that page is this one. */
export const selectPageActive = (state: WithSubpages, page: SubpagePlace) =>
  selectActiveSubpage(state, page.popupId) === page.pageId &&
  selectOpenPageSurfaceId(state, page.popupId, page.pageId) === page.surfaceId

/**
 * The Surface id of the page below `page` in its stack: its popup's root
 * surface (the popup's id) for the first page, `null` for one that's gone.
 */
export const selectPageParentSurfaceId = (
  state: WithSubpages,
  page: SubpagePlace,
): string | null => {
  const { stack } = selectSubpages(state, page.popupId)
  const index = stack.lastIndexOf(page.pageId)
  if (index <= 0) return page.popupId
  // Every string is a valid page id, including the empty string.
  const previous = stack[index - 1]
  return previous === undefined
    ? null
    : selectOpenPageSurfaceId(state, page.popupId, previous)
}

/**
 * Whether Escape on `page` closes the whole menu tree, as registered, while
 * the page is in its stack (`false` once it's closed: nothing renders in a
 * closed page to read it).
 */
export const selectPageClosesRoot = (state: WithSubpages, page: SubpagePlace) =>
  selectSubpages(state, page.popupId).pages.get(page.pageId)?.closeRootOnEsc ??
  false

/** A level, as the subpage reads go: its tree, its popup and the page it's in. */
export interface SubpageLevel {
  readonly tree: MenuTreeStore
  readonly popupId: string
  readonly page: SubpagePlace | null
}

/**
 * Whether `level` is a page of its own popup: the page it's in is one of
 * that popup's, not an outer popup's (a submenu, or a menu nested in a
 * page's content, is its own popup's root, whatever its pages are called).
 * Fixed for the level's life.
 */
export const isPageOfPopup = (level: SubpageLevel) =>
  level.page !== null &&
  level.page.tree === level.tree &&
  level.page.popupId === level.popupId

/**
 * Whether a Surface at `level` shows: its page while that page is open, or
 * its popup's root surface while no page is.
 */
export const selectSurfaceShows = (
  state: WithSubpages,
  level: SubpageLevel,
): boolean => {
  const active = selectActiveSubpage(state, level.popupId)
  if (level.page && isPageOfPopup(level)) {
    return active === level.page.pageId
  }
  return active === null
}
