---
'@bazza-ui/react': minor
---

`Combobox` now runs on our own popup layer instead of Base UI's popover: its root, portal, positioner, popup, backdrop and arrow are ours, and it no longer ships any of Base UI's popover. It opens, positions, locks the page's scroll, marks the page, keeps focus in its input, and closes as before, with these changes:

- **Breaking change.** `Combobox.Root.Props` no longer extends Base UI's `PopoverRoot.Props`: `Combobox.Root` no longer takes a Base UI popover `handle` (so a Base UI `Popover.Trigger` with that handle no longer opens it), `triggerId` or `defaultTriggerId`, and its `children` can't be a function.
- **Breaking change.** `Combobox.Positioner.Props` no longer extends Base UI's `PopoverPositioner.Props`, and `Combobox.Positioner.State` is Combobox's own. The placement props are the same (`anchor`, `side`, `align`, `sideOffset`, `alignOffset`, `collisionBoundary`, `collisionPadding`, `collisionAvoidance`, `sticky`, `arrowPadding`, `positionMethod`, `disableAnchorTracking`), with `direction` added; `align`, in the props and the state, is still `start`, `center` or `end`.
- A modal combobox's backdrop is cut out around its `InputWrapper`, or around its input when there's no wrapper, as Base UI's combobox cuts out its input group. Before, it covered the whole page, the `Icon` and `Clear` included.
- A press on the `InputWrapper` beside the input (not on its `Icon`, `Clear` or another interactive element in it) keeps focus in the input and leaves the combobox open, as Base UI's `Combobox.InputGroup` does. Before, it closed the combobox (`outside-press`) and focus went to the page's `body`.
- Tab out of the input moves focus to the next tabbable element, and closes the combobox (`focus-out`). Before, focus went to the page's `body`. With nothing tabbable after the input, Tab moves focus into the popup, which stays open; before, it closed the combobox.
- Focus moving to an element in the popup outside its `List` (a button beside it), or a press on one, leaves the combobox open. Before, it closed it (`focus-out` or `outside-press`).
- A touch outside the combobox closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down. A `<label>` in the popup that clicks a control outside still closes it, now as focus moves to the control (`focus-out`) instead of `outside-press`.
- `actionsRef.current.close()` now closes the combobox while its input has focus. Before, it did nothing then.
- Escape in the input closes the combobox even when the input's `onKeyDown` calls `event.preventBaseUIHandler()`, as Base UI's own combobox does. Before, the combobox stayed open.
- With two unrelated comboboxes open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
- Inside a Base UI `Dialog`, Escape in the input closes only the combobox, and focus stays in the input. Before, it closed the Dialog too. The combobox now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
- A Base UI popup opened from inside the combobox (a Base UI `Popover`, or a `SuggestionMenu`, which runs on Base UI's popover) now portals to `body`. Before, it nested inside the combobox's portal element. Pass its portal a `container` to keep it nested.
- The combobox's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its popup has no focus guards around it (`data-base-ui-focus-guard`). The input, positioner, popup, backdrop and arrow keep their data attributes and CSS variables.
