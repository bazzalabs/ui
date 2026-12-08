---
'@bazza-ui/react': patch
---

Render a menu's trigger once as it mounts. `DropdownMenu.Trigger`, `Select.Trigger`, `CommandMenu.Trigger` and each `SubmenuTrigger` rendered a second time as they mounted, for their element and their popup layer's parts. A trigger now keeps its element in state only while `openOnHover` needs it, and reads the layer's keys as each key comes, so a page of closed menus mounts in one commit.
