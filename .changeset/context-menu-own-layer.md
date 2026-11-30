---
'@bazza-ui/react': minor
---

`ContextMenu` now runs on our own popup layer instead of Base UI's popover: its root, portal, positioner, popup, backdrop, arrow and submenus are ours. It opens, positions, locks the page's scroll, marks the page, moves and returns focus, and closes as before, with these changes:

- A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. Starting to scroll the page outside the menu no longer closes it. A mouse or pen press still closes it as it goes down (`closeOnOutsidePress="pointerdown"`, the default) or as it clicks (`"click"`).
- With two unrelated context menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both. With focus in one of them, Escape still closes only that one.
- Inside a Base UI `Dialog` (or another Base UI popup), the menu now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
- A Base UI popup opened from inside the menu (a Base UI `Popover`, or a `Combobox` or `SuggestionMenu`, which run on Base UI's popover) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested.
- Such a Base UI popup also keeps its own count of the `data-base-ui-inert` marks on the page. While it's open, it marks the menu's portal element where it used to mark the menu's positioner. When it closes, it removes the page's mark even though the menu is still open. Nothing in the menu reads the mark, so the menu behaves the same; only Base UI popups do.
- The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The positioner, popup, backdrop and arrow keep their data attributes and CSS variables.
