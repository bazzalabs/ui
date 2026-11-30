---
'@bazza-ui/react': patch
---

The shared menu parts (`Portal`, `Positioner`, `Popup`, `Backdrop`, `Arrow`, `SubmenuTrigger`) and submenus now render the parts of the popup layer their menu opens on, ready for menus to move off Base UI's popover. Every menu still opens on Base UI's popover, so nothing they render or do changes. `PopupMenuPortal` is now a component of its own around Base UI's portal, with the same props.
