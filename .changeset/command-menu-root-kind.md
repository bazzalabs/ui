---
'@bazza-ui/react': patch
---

`CommandMenu.Root` now renders through a root that picks its popup layer, and `CommandMenu.Trigger`, `Portal`, `Backdrop` and `Popup` render that layer's parts, ready for CommandMenu to move off Base UI's `Dialog`. CommandMenu still opens on Base UI's `Dialog`, so nothing it renders or does changes.
