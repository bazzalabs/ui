---
'@bazza-ui/react': minor
---

The menus' own document and trigger listeners no longer act on an event before your React handler for it:

- `DropdownMenu.Trigger` and `Select.Trigger` close their open menu on `pointerdown` after your `onPointerDown` (`event.preventBaseUIHandler()` in it skips the close; the click then closes the menu instead), and your `onClick` now sees the click that press fires. A press that closed the menu without a click (released off the trigger, or a right-click) no longer swallows the next click or key that opens it.
- During a keyboard span or a drag selection, your `onKeyDown` sees Escape before the menu cancels the gesture.
- A press inside a `SuggestionMenu` popup reaches your `onMouseDown` before the menu keeps focus in the input; `event.preventBaseUIHandler()` in the popup's `onMouseDown` lets the press take focus.

Migration: an `onClick` on a trigger now also runs for the click of a press that closed the menu. An `onKeyDown` that calls `event.stopPropagation()` on Escape during a keyboard span or a drag selection still cancels the gesture, just after the event's dispatch.
