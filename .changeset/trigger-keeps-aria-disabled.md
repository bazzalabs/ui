---
'@bazza-ui/react': patch
---

`DropdownMenu.Trigger`, `Select.Trigger` and `CommandMenu.Trigger` keep the `aria-disabled` of a component they render. A trigger rendered as Base UI's `<Button disabled focusableWhenDisabled />` lost its `aria-disabled="true"` in canary.19, so screen readers announced it as available while it ignored clicks. The same happened to a trigger given `disabled` itself, rendered as a `focusableWhenDisabled` `Button`. Both have `aria-disabled="true"` again, as with Base UI's own triggers.
