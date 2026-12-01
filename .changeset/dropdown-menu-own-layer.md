---
'@bazza-ui/react': minor
---

`DropdownMenu` now runs on our own popup layer instead of Base UI's popover: its root, trigger, portal, positioner, popup, backdrop, arrow and submenus are ours. It opens, positions, locks the page's scroll, marks the page, moves and returns focus, and closes as before, with these changes:

- **Breaking change.** `DropdownMenu.Root` no longer takes a Base UI popover `handle` (`Popover.createHandle()`), and a Base UI `Popover.Trigger` with that handle no longer opens the menu. `DropdownMenu.createHandle` brings detached triggers back in the next release. `DropdownMenu.Root.Props` no longer extends Base UI's `PopoverRoot.Props`. It keeps `triggerId` and `defaultTriggerId`, which take effect with detached triggers in the next release: until then they name no trigger, as before.
- A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. Starting to scroll the page outside the menu no longer closes it. A mouse or pen press still closes it as it goes down (`closeOnOutsidePress="pointerdown"`, the default) or as it clicks (`"click"`).
- With two unrelated dropdown menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both. With focus in one of them, Escape still closes only that one.
- When the menu was opened with a click and then moves to a second trigger that opens on hover, focus stays in the menu. Before, it went back to the first trigger.
- Inside a Base UI `Dialog` (or another Base UI popup), the menu now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
- A Base UI popup opened from inside the menu (a Base UI `Popover`, or a `Select`, which still runs on Base UI's popover) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested. It also keeps its own count of the `data-base-ui-inert` marks on the page: while it's open, it marks the menu's portal element where it used to mark the menu's positioner, and when it closes, it removes the page's mark even though the menu is still open. Nothing in the menu reads the mark, so the menu behaves the same; only Base UI popups do.
- In browsers whose `focus()` doesn't take `preventScroll` (Chrome on Android, Samsung Internet), a press outside no longer returns focus to the trigger, so the page doesn't scroll, as Base UI's popover has it.
- The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The trigger, positioner, popup, backdrop and arrow keep their data attributes and CSS variables.

`ContextMenu`'s submenus also stay open when a script moves focus from one of them to the page, as its root does, and as they did before it moved onto our own layer.
