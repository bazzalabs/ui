---
'@bazza-ui/react': patch
---

Event handlers on `DropdownMenu.Trigger`, `Select.Trigger` and `ContextMenu.Trigger` now type `event.preventBaseUIHandler()`. Calling it already skipped the trigger's own handling; TypeScript rejected the call. Event handlers on `Select.Positioner` and `Combobox.Positioner` keep typing it, now that the positioners are ours rather than Base UI's.
