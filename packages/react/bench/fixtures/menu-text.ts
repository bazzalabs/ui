/**
 * What the fixtures (`ship-menu.tsx`), their floor apps and the bench's page
 * share without any menu machinery: the text a row is searched by, its
 * forced order, the rows' heights, and the matchers. The fixtures match with
 * the library's own scorer (`defaultFilter`); the floors with a frozen copy
 * of it (`floorFilter`, `floorReferenceFilter`), so a change to the library's
 * scorer never changes the work a floor does. Floors import this, not
 * `ship-menu.tsx`, so their bundles stay free of `@bazza-ui/react`'s parts.
 */
import { defaultFilter } from '@bazza-ui/menu-core'
import { frozenCommandScore } from '../boot/floors/frozen-command-score.js'
import type { Entry } from './ship-menu.js'

export type Density = 'menu' | 'command'

/** Each row kind's height (Ship's estimates; the bench's CSS holds rows to them). */
export const HEIGHTS: Readonly<
  Record<
    Density,
    {
      readonly row: number
      readonly label: number
      readonly separator: number
      readonly max: number
    }
  >
> = {
  menu: { row: 32, label: 24, separator: 9, max: 340 },
  command: { row: 46, label: 36, separator: 9, max: 398 },
}

/** A heading under rows gets room above it (`space.md` less `space.xs`). */
export const LABEL_AFTER_EXTRA = 8

export type SlotKind = 'row' | 'label' | 'separator' | 'empty'

/** The height a virtualized list gives a row, after the row before it. */
export function slotHeight(
  density: Density,
  kind: SlotKind,
  before: SlotKind | undefined,
): number {
  const heights = HEIGHTS[density]
  return kind === 'label'
    ? heights.label + (before === 'row' ? LABEL_AFTER_EXTRA : 0)
    : kind === 'separator'
      ? heights.separator
      : heights.row
}

const withDetail = (
  keywords: readonly string[] | undefined,
  detail: string | undefined,
) => (detail === undefined ? keywords : [...(keywords ?? []), detail])

/**
 * The text a row is searched by, exactly as `toNodeDefs` gives the library:
 * its value (the label) and its keywords (Ship's `searchedBy` for an item,
 * its `detail` and `description` with them; `withDetail` for a checkbox or
 * a page). `undefined` for a group or a separator.
 */
export function searchTextOf(
  entry: Entry,
):
  | { readonly value: string; readonly keywords: readonly string[] | undefined }
  | undefined {
  switch (entry.kind) {
    case 'item':
      return {
        value: entry.label,
        keywords: withDetail(
          entry.description === undefined
            ? entry.keywords
            : [...(entry.keywords ?? []), entry.description],
          entry.detail,
        ),
      }
    case 'checkbox':
    case 'page':
      return {
        value: entry.label,
        keywords: withDetail(entry.keywords, entry.detail),
      }
    case 'submenu':
      return { value: entry.label, keywords: entry.keywords }
    default:
      return undefined
  }
}

/** A row's forced order in a search's results (Ship's `orderOf`, the library's `forceOrder`). */
export function forceOrderOf(entry: Entry): {
  readonly forceOrder?: number
  readonly forceOrderMinScore?: number
} {
  if (
    (entry.kind !== 'item' && entry.kind !== 'page') ||
    entry.order === undefined
  )
    return {}
  return {
    forceOrder: entry.order,
    ...(entry.orderMinScore === undefined
      ? {}
      : { forceOrderMinScore: entry.orderMinScore }),
  }
}

export type Scorer = (
  value: string,
  search: string,
  keywords?: string[],
) => number

/**
 * A search of `#` then a number names one thing: only a row with that exact
 * word matches. Anything else is `score`'s fuzzy match (Ship's
 * `referenceFilter`, the Filter menu's).
 */
const referenceFilterOver =
  (score: Scorer): Scorer =>
  (value, search, keywords) => {
    const typed = search.trim().toLowerCase()
    if (!/^#\d+$/.test(typed)) return score(value, search, keywords)
    return [value, ...(keywords ?? [])].some((text) =>
      text.toLowerCase().split(/\s+/).includes(typed),
    )
      ? 1
      : 0
  }

/** Ship's `referenceFilter` over the library's scorer: the fixtures'. */
export const referenceFilter: Scorer = referenceFilterOver(defaultFilter)

/** The floors' scorer: the frozen copy of the library's. */
export const floorFilter: Scorer = frozenCommandScore

/** Ship's `referenceFilter` over the frozen scorer: the floors'. */
export const floorReferenceFilter: Scorer =
  referenceFilterOver(frozenCommandScore)

export { defaultFilter }
