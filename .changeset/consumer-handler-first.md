---
'@bazza-ui/react': minor
---

Every menu part now runs your event handler before its own, as Base UI does, and `event.preventBaseUIHandler()` in it skips the part's. This changes the order for:

- the press on every row (`pointerdown` on `Item`, `RadioItem`, `CheckboxItem`, `LinkItem`, `SubpageTrigger`, `SubpageBackItem`, `Select.Item`, `Combobox.Item`);
- the `pointerdown` that keeps focus in the input on `List`, `Surface`, `SubmenuTrigger`, `Combobox.Clear` and `Combobox.Icon`;
- `Popup`'s pointer enter and move, `ScrollArrow`'s pointer enter and leave, and `SubmenuTrigger`'s pointer enter and move;
- `Input`'s Backspace that goes back a subpage;
- the popups' `onPointerDownCapture`.

A few steps still run whatever your handler does (a `preventBaseUIHandler()` call, or an error it throws, in your handler or your `render` element's), because the menu breaks without them: a popup reporting the pointer over it, a submenu trigger recording the pointer's trail, a scroll arrow stopping on leave, a popup claiming a press inside it, and a disabled `LinkItem` cancelling its click. The click a CheckboxItem's drag release fires still never reaches your `onClick`.

Migration: your `pointerdown` handler on these parts now sees `event.defaultPrevented === false`, since the part hasn't kept focus yet. Call `event.preventBaseUIHandler()` in it to skip the part's handling (a row's press and drag selection, the focus-keeping `preventDefault()`, the submenu trigger's press, the subpage Backspace).
