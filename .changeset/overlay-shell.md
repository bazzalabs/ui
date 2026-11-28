---
'@bazza-ui/react': patch
---

Every menu now does the same cleanup when its popup's close completes. `Select` and `Combobox` now reset their List's row width (`measureRowWidth`) and go back from an open subpage to the root page when the close completes, as the other menus do; before, a kept-mounted `Select` reopened on the subpage it closed on. `SuggestionMenu` now runs the same search step too: its search is its query, which stays as it is. A List with `measureRowWidth` in a kept-mounted popup (`keepMounted`) now measures its rows again each time the popup opens again, so `--row-width` is set after a reopen; before, it stayed unset after the first close in every menu but `Select` and `Combobox`, which now reset it too. `onOpenChangeComplete` still runs once, after the cleanup.
