---
'@bazza-ui/react': minor
---

A consumer's `event.preventDefault()` in a handler on a menu part no longer skips the part's own handling: it only blocks the browser's default action, as in Base UI. Call `event.preventBaseUIHandler()` to skip the part's handling instead. This applies to every row's click and pointer move, `SubpageBack`, `SubmenuTrigger`'s pointer enter, move and leave, the List's, Input's and Surface's keys, the Combobox input's focus, blur, click and keys, `Combobox.Clear` and `Combobox.Icon` clicks, `ContextMenu.Trigger`'s context menu and touch start, and `CommandMenu.Backdrop`'s press, including a handler on the part's `render` element. A `preventDefault()` from an element inside the part (a child's handler) still keeps the part's handling out, as the Surface's Tab and the List's keys always have.

Migration: if you call `event.preventDefault()` in a menu part's handler to stop the menu (for example to keep `CommandMenu.Backdrop` from closing the menu), call `event.preventBaseUIHandler()` instead.
