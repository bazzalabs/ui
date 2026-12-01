---
'@bazza-ui/react': minor
---

`SuggestionMenu` now runs on our own popup layer instead of Base UI's popover: its root, portal, positioner, popup and arrow are ours, and it no longer ships any of Base UI's popover. It opens from its handle, places its popup against the caret, marks the page, keeps focus in its host, and closes as before, with these changes:

- **Breaking change.** `SuggestionMenu.Root.Props` no longer extends Base UI's `PopoverRoot.Props`: `SuggestionMenu.Root` no longer takes `defaultTriggerId`. `onOpenChangeComplete` stays.
- Tab out of the host moves focus to the next tabbable element, and closes the menu (`focus-out`). Before, focus went to the page's `body`.
- From a focusable element in the popup (a field beside the list), Tab and Shift+Tab move focus in the page's order, and the menu stays open, as Base UI's combobox does: Tab past the popup, Shift+Tab to the element before it. Before, Tab left focus on a hidden focus guard, and Shift+Tab sent it back to the host.
- A host inside an open popup (a `DropdownMenu`'s, say) whose `SuggestionMenu.Root` renders elsewhere now counts as part of that popup: picking a suggestion leaves the popup open. Before, it closed it (`outside-press`). A press outside both closes both, the enclosing popup's `onOpenChange` called first.
- A press on a host inside a shadow root no longer closes the menu. Before, it was taken for a press outside.
- A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down.
- With two unrelated suggestion menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
- Inside a Base UI `Dialog`, the menu now portals to `body`. Before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` marks fall on the Dialog's portal element where they fell on the Dialog's popup.
- A Base UI popup opened from inside the menu (a Base UI `Popover`) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested.
- The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its popup has no focus guards around it (`data-base-ui-focus-guard`). The positioner, popup and arrow keep their data attributes and CSS variables.
