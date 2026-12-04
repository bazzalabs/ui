---
'@bazza-ui/react': patch
---

In development, an Escape `keydown` dispatched at `window` while a menu is open no longer throws `TypeError: Failed to execute 'contains' on 'Node'`. The check that warns of an Escape the popup's `onKeyDown` didn't take now passes over a key that isn't at an element, so the menu closes as it does in production. An Escape dispatched at `document` already worked and is unchanged.
