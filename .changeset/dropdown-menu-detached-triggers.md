---
'@bazza-ui/react': minor
---

Add detached triggers to `DropdownMenu`, as Base UI's popover has them. Create a handle with `DropdownMenu.createHandle<Payload>()` and pass it as `handle` to `DropdownMenu.Root` and to any `DropdownMenu.Trigger`, inside the root or anywhere else on the page.

- A trigger can give the menu a `payload`. The root's `children` can be a function, `({ payload }) => …`, which receives the payload of the trigger the menu is open from.
- A click on a detached trigger opens the menu there. A click on the trigger the menu is open from closes it (`trigger-press`). With `modal={false}`, a click on another trigger moves the menu to it. A modal menu (the default) closes instead, because its backdrop takes the click, as with Base UI's modal popover. `handle.open(id)` moves it either way.
- With `modal={false}`, a press on a trigger inside the root while the menu is open from another trigger now moves the menu to it (`trigger-press`), as Base UI's popover does. Before, it closed the menu. A press on the trigger the menu is open from still closes it as the press goes down (`closeOnOutsidePress="pointerdown"`).
- A detached trigger is disabled with its root (`disabled` on `DropdownMenu.Root`), with the `disabled` and `data-disabled` attributes, as a trigger inside the root is.
- The handle opens the menu from a trigger by its `id` (`handle.open(id)`), closes it (`handle.close()`), and says whether it's open (`handle.isOpen`).
- `DropdownMenu.Trigger` now passes its `id` to its trigger, so `triggerId` and `defaultTriggerId` on the root name it. Before, they named no trigger, and the menu opened at the page's corner.
- When the menu moves from one trigger to another while open, `onOpenChange` is called with `true` and the new trigger, as Base UI's popover calls it. Calling `eventDetails.cancel()` keeps the menu where it is. Before, the move wasn't reported.
- `eventDetails.trigger` is now the trigger an open change came from, as in Base UI: in the `onOpenChange` of `DropdownMenu`, `Select` and `Combobox`, and of every submenu (`DropdownMenu.Submenu`, `ContextMenu.Submenu`), whose changes name its `SubmenuTrigger` whatever made them (a hover, a key, a close).
