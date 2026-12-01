---
'@bazza-ui/react': minor
---

`Select` now runs on our own popup layer instead of Base UI's popover: its root, trigger, portal, positioner, popup, backdrop and arrow are ours, and it no longer ships any of Base UI's popover. It opens, aligns its selected item with the trigger, positions, locks the page's scroll, marks the page, moves and returns focus, and closes as before, with these changes:

- **Breaking change.** `Select.Root.Props` no longer extends Base UI's `PopoverRoot.Props`: `Select.Root` no longer takes a Base UI popover `handle` (so a Base UI `Popover.Trigger` with that handle no longer opens it), `triggerId` or `defaultTriggerId`, and its `children` can't be a function.
- **Breaking change.** `Select.Positioner.Props` no longer extends Base UI's `PopoverPositioner.Props`, and `Select.Positioner.State` is Select's own. The placement props are the same (`anchor`, `side`, `align`, `sideOffset`, `alignOffset`, `collisionBoundary`, `collisionPadding`, `collisionAvoidance`, `sticky`, `arrowPadding`, `positionMethod`, `disableAnchorTracking`), with `direction` added; `align`, in the props and the state, is still `start`, `center` or `end`.
- A touch outside the select closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down (`closeOnOutsidePress="pointerdown"`, the default) or as it clicks (`"click"`).
- With two unrelated selects open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
- Inside a Base UI `Dialog` (or another Base UI popup), the select now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
- A Base UI popup opened from inside the select (a Base UI `Popover`, or a `Combobox` or `SuggestionMenu`, which run on Base UI's popover) now portals to `body`. Before, it nested inside the select's portal element. Pass its portal a `container` to keep it nested. While it's open, it marks the select's portal element.
- The select's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The trigger's generated `id` no longer starts with `base-ui-` (inside a `Field`, it's still the Field's control id). The trigger, positioner, popup, backdrop and arrow keep their data attributes and CSS variables.
