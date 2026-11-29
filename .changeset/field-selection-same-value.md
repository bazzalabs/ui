---
'@bazza-ui/react': patch
---

`Select` and `Combobox` no longer call `onValueChange` when you pick the value that's already selected (single selection): a row whose value `isItemEqualToValue` matches the current one, or a clearable `null` row while nothing is selected. The popup still closes. Multiple selection is unchanged: picking a row toggles it.

`isItemEqualToValue` is now always called as `(itemValue, selectedValue)`, as its type says, when showing a row as selected and when adding or removing a value in multiple selection too (those passed the selected value first). It's never called with an empty value (`null`, `undefined` or `''`, as after `Combobox.Clear`): an empty side matches only itself. A comparer that isn't symmetric may need its arguments swapped.
