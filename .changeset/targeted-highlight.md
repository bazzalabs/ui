---
'@bazza-ui/react': patch
---

Move the highlight faster in menus with many rows. In a `DropdownMenu`, `ContextMenu`, `CommandMenu`, `Select`, `Combobox` or `SuggestionMenu`, an arrow key now wakes only the row the highlight leaves and the row it reaches, instead of every row's store subscription; a `List` with an `Input` beside it no longer renders again as the highlight moves (its render function is called again only when its `search` or `filteredCount` changes); and the rows' document order is kept between keys while no row was added, removed or moved, instead of being checked row by row on every key.
