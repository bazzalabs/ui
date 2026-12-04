---
'@bazza-ui/react': patch
---

`DropdownMenu.Trigger` and `CommandMenu.Trigger` inside a Base UI composite, such as a `Toolbar` or `Menubar`, leave their `tabIndex` to the composite again, as Base UI's `Menu.Trigger` and `Dialog.Trigger` do. Since canary.19, a trigger rendering `Toolbar.Button` (`<DropdownMenu.Trigger render={<Toolbar.Button />} />`) set `tabIndex={0}`, so the toolbar had an extra Tab stop.

Inside a composite, `DropdownMenu.Trigger`, `CommandMenu.Trigger` and `Select.Trigger` also set `aria-disabled` when they render a native `<button>`, as Base UI's triggers do, so a disabled trigger rendering `Toolbar.Button` is announced as disabled again.

`Select.Trigger` follows Base UI's `Select.Trigger`, which sets its own `tabIndex`: `0`, or `-1` while disabled, inside a composite too. So a `Select.Trigger` rendering `Toolbar.Button` is still its own Tab stop, as Base UI's is, and a disabled `Select.Trigger` now has `tabIndex={-1}` where it had `0`.
