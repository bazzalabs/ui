---
'@bazza-ui/react': patch
---

Open menus with many rows faster. In a `DropdownMenu`, `ContextMenu`, `CommandMenu`, `Select`, `Combobox` or `SuggestionMenu`, a row's element is tracked without rendering the row again, so a row with a `value` or `id` renders once as the menu opens (a row whose value is its text still renders again once it reads it, as before). Each item holds one store subscription instead of three, and `Select.Item` and `Combobox.Item` no longer register their select handler again on every render.

A row now makes one generated id instead of two, so rows' generated DOM ids change on the client and the server (`item-_r_b_` becomes `item-_r_a_`), and ids generated after them on the client can shift too. A row's DOM id from its `id` prop is unchanged.

Fix an item losing what selecting it does after its `disabled`, `keywords`, `shortcut`, `forceOrder`, `forceScore` or group changed: an `Item` with the same `onSelect` (disabled, then enabled again, say) closed the menu on a click or Enter without calling it. And of two rows with the same value and different `onSelect` callbacks, unmounting the earlier row now keeps the later row's callback.
