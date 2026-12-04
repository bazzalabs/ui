---
'@bazza-ui/react': patch
---

A menu no longer closes when focus moves back to the element that had it just before the menu opened, as Base UI's popups don't. This could happen while a pointer was held down outside the menu: then focus leaving its popup closes it. `DropdownMenu`, `ContextMenu`, `Select`, a non-modal `CommandMenu` and submenus closed there, modal or not. The close was reported as `focus-out`, or as `outside-press` when the held press was outside the menu and not on an element from `getDismissExemptElements`. Moving focus anywhere else under a held pointer still closes them, as before and as in Base UI.

- A submenu now stays open when focus moves back to its parent's `List` this way, since that's where focus was as the submenu opened.
- `Combobox` and `SuggestionMenu` don't change: focus leaving the input still closes them. A modal or `'trap-focus'` `CommandMenu` still never closes on a focus move.
