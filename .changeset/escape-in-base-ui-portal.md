---
'@bazza-ui/react': patch
---

Escape in a menu portaled into a Base UI popup now closes only the menu, and focus returns to its trigger. A `DropdownMenu`, `ContextMenu`, `Select` or `Combobox` whose `Portal` was given a `container` inside a Base UI portal (the `Dialog`, `Drawer` or `Popover` it's opened from, to keep a scoped theme, say) took itself for a Base UI popover open inside its own popup and left the key alone. The Base UI popup closed on it, with reason `escape-key`, and the menu unmounted with it. A menu portaled anywhere else, the page's body included, wasn't affected. Escape still goes to a consumer's Base UI `Popover` open inside the menu.
