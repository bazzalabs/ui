---
'@bazza-ui/react': minor
---

`CommandMenu` now runs on our own dialog layer instead of Base UI's `Dialog`: its root, trigger, portal, backdrop and popup are ours, and it no longer ships any of Base UI's dialog. It opens from its trigger or its hotkey, locks the page's scroll, marks the page, traps, moves and returns focus, counts a command menu nested in it, and closes as before, with these changes:

- **Breaking change.** `CommandMenu.Trigger` no longer takes Base UI's `handle` or `payload`: put the trigger inside its `CommandMenu.Root`. `CommandMenu.Trigger.Props`, `Portal.Props`, `Backdrop.Props` and `Popup.Props` no longer extend Base UI's dialog part props; every other prop they took stays.
- `CommandMenu.Root` takes `modal="trap-focus"`: focus stays in the menu, but the page's scroll isn't locked and no backdrop covers it.
- The popup's and backdrop's `state.transitionStatus` is typed `'starting' | 'ending' | undefined`. It was never `'idle'` for a command menu, and the type no longer lists it, so comparing it with `'idle'` is now a type error.
- A touch outside the menu closes it as it taps, or as it moves away, instead of as it touches down. A mouse or pen press still closes it as it goes down.
- With two unrelated command menus open, Escape pressed while focus is on the page closes only the one opened last. Before, it closed both.
- A click outside that no press made (a script's `click()`) still closes a non-modal menu, now after the clicked element's own handlers have run instead of before.
- Inside a Base UI `Dialog`, the menu no longer counts as a dialog nested in it: the Dialog's popup has no `data-nested-dialog-open` or `--nested-dialogs` for it, and the menu's popup has no `data-nested`. Its `CommandMenu.Backdrop` now renders there, where a nested dialog's was hidden: set it up as for a top-level menu. The menu now portals to `body`; before, it nested inside the Dialog's portal element. Pass its portal a `container` to keep it there. While it's open, the page's `data-base-ui-inert` and `aria-hidden` marks fall on the Dialog's portal element where they fell on the Dialog's popup. Escape and a press on the page still close the menu alone.
- A press on a non-modal command menu's backdrop inside a Base UI `Dialog` no longer closes the Dialog too.
- A Base UI popup opened from inside the menu (a Base UI `Popover`) now portals to `body`. Before, it nested inside the menu's portal element. Pass its portal a `container` to keep it nested.
- The menu's portal element carries `data-layer-portal` instead of `data-base-ui-portal`, and its focus guards carry `data-layer-focus-guard` instead of `data-base-ui-focus-guard`. The trigger, backdrop and popup keep their data attributes and CSS variables.
