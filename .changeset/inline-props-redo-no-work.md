---
'@bazza-ui/react': patch
---

Props written inline no longer redo work on every render. An inline `deepSearch={{ … }}` no longer runs the deep search again on each render (it ran twice per keystroke), and an inline `onHighlightChange`, `onValueChange`, `onValuesChange` or `onInputValueChange` no longer renders every row again. The same goes for an inline `debug`, `collisionPadding`, `collisionAvoidance`, `collisionBoundary`, `SubmenuTrigger` `delay` or `GroupValue` `positional` (an equal object is the same value; one changed in place is still seen), for an inline `initialFocus` or `finalFocus` function on a `Popup`, and for an inline `onSelect` (on `Item`, `TreeItem` and the other rows), `onCheckedChange`, `onSelectAsync`, an `Input`'s `onValueChange` or `Combobox.Surface`'s `onSearchChange`. A row of a Select or Combobox with `items` finds its label through a lookup built once per `items` array instead of searching the array; an array changed in place is still read as it is.

A callback that changes between renders is now always called in its latest version, as `onOpenChange` already was.

Functions called while rendering (`filter`, `normalizeSearch`, `isItemEqualToValue`, `itemToStringLabel`, `itemToStringValue`) and `getAriaSelectionText` keep their identity: define them outside the component, or memoize them.
