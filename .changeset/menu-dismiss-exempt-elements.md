---
'@bazza-ui/react': patch
---

Add `getDismissExemptElements` to `DropdownMenu.Root` and `ContextMenu.Root`, as `CommandMenu.Root` has it: elements outside the menu whose press, or focus moving to them, doesn't close it or its submenus, read when the event happens. A modal menu's backdrop takes presses on the elements under it, so on a modal menu it only reaches elements stacked above the backdrop. Since canary.19, an element outside a menu no longer keeps it open by carrying `data-popup-open`: return it from `getDismissExemptElements` instead.
