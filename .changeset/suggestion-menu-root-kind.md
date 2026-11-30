---
'@bazza-ui/react': patch
---

`SuggestionMenu.Root` now renders through a root that picks its popup layer, ready for SuggestionMenu to move off Base UI's popover. SuggestionMenu still opens on Base UI's popover, so nothing it renders or does changes.
