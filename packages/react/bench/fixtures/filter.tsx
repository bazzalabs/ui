/**
 * The `filter` fixture: Ship's sidebar Filter menu, ported from Ship's
 * `apps/desktop/src/renderer/shell/FilterMenu.tsx` (the menu, `valueEntries`'
 * layout) and `shell/SidebarFilterMenu.tsx` (the sidebar's properties, their
 * values, time and text rows, counts), over its wrapper
 * `packages/ui/src/primitives/menu/menu.tsx` (ported in `ship-menu.tsx`) and
 * `primitives/dropdown-menu/dropdown-menu.tsx`.
 *
 * Behaviours copied: a DropdownMenu of the properties under their headings,
 * its search box always shown ("Filter by…", `FilterMenu.tsx`'s `searchable`
 * and `onSearchChange`), from the second letter deep-searching every
 * property's values across all its sibling submenus, each found value shown
 * after the property it's in;
 * each property a submenu with its own search box (as tall as its rows), of
 * checkbox rows that keep the menu open, each with its count at its end; a
 * tree's parent (a model run in several harnesses, a folder of folders)
 * ticked when all its children are, mixed when some are; ticked values first,
 * apart; values that keep no chat folded behind "Show N … with no chats",
 * which unfolds them in place; a submenu's rows laid out as it opens and kept
 * while it's open (a row ticked stays where it is), laid out afresh on a
 * search or the next opening; every tick builds the whole menu's `items`
 * again (Ship's `observer`), the counts of every other property following;
 * time properties as Within / Older than presets; Title as its box alone
 * until something's typed; Clear filters while any are set; its rows made
 * only while it shows.
 *
 * Made up, at 10x and 100x only: Area (`data.ts`'s `areaField`), a property
 * whose values nest 6 submenus deep (Area › Region › District › Block ›
 * Street › Lot › its units), so depth is measured through submenus as well
 * as through cmdk's pages; each of its submenus' search boxes searches its
 * whole subtree from the second letter (`searchesInside`), where Ship's
 * submenus search only their own rows.
 *
 * Not copied: the chips (`FilterChipRow`); a time typed in words
 * (`readTimeframe`: a typed time shows the hint row); what the filters do to
 * the sidebar. Counts are a deterministic function of the generator's counts
 * and what's ticked elsewhere, where Ship counts its chats (`countsOf`).
 */
import * as React from 'react'
import { DropdownMenu as Parts } from '../../src/dropdown-menu/index.js'
import { asApp } from './app-time.js'
import type { FilterData } from './data.js'
import { useFilterMenu } from './filter-items.js'
import { MenuPopup, toNodeDefs } from './ship-menu.js'

/** The sidebar's Filter button and its menu, over Ship's `DropdownMenu` wrapper. */
export function FilterFixture({ data }: { readonly data: FilterData }) {
  const menu = useFilterMenu(data)
  const { items } = menu
  const content = React.useMemo(
    () => asApp(() => toNodeDefs(items, 'menu', { density: 'menu' })),
    [items],
  )
  return (
    <Parts.Root
      open={menu.open}
      onOpenChange={menu.onOpenChange}
      onOpenChangeComplete={menu.onOpenChangeComplete}
    >
      <Parts.Trigger
        render={<button type="button" />}
        aria-label={menu.on ? 'Filter, on' : 'Filter'}
      >
        <span aria-hidden data-icon="filter" />
      </Parts.Trigger>
      <MenuPopup
        content={content}
        align="end"
        maxHeight="none"
        searchable
        searchPlaceholder="Filter by…"
        onSearchChange={menu.onSearchChange}
      />
    </Parts.Root>
  )
}
