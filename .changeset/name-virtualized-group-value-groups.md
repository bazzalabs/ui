---
'@bazza-ui/react': patch
---

Name the groups of virtualized menus built from `GroupValue` rows. Rows that share a `groupId` with no `Group` around them, as a virtualizer's flat heading and item rows are, now have their options described (`aria-describedby`) by the group's `GroupLabel` text, which stays after the heading row scrolls out of view. `GroupValue` takes a new `label` prop: pass the group's name on each of its rows to name the group even while its heading row isn't rendered.
