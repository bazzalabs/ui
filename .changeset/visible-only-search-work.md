---
'@bazza-ui/react': patch
---

Searching a data-first menu with thousands of results does less work after matching: results are sorted once instead of twice, the list's rows are collected in one pass, and keeping results in place between searches costs less. In a virtualized data-first list, keyboard order comes straight from the list's rows while no row's part changes its `disabled` (JSX rows next to them are still placed by document position), new virtualized items no longer rebuild the list's rows, and positions are worked out over the rows that render rather than every row. What shows, its order and what render functions receive are unchanged.

Fixes results with an infinite `forceOrder` or `forceScore` (`Infinity`, `-Infinity`) sorting in an arbitrary order: they now sort as any other value, and rows that tie on an infinite forced order still sort by kind, then score.
