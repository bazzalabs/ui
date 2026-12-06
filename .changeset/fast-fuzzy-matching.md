---
'@bazza-ui/react': patch
---

Searching menus with thousands of rows is faster: `commandScore` (the default `filter`) rules out most rows without formatting them and matches the rest without regular expressions, and a data-first surface searching with the built-in filter keeps each row's prepared text between keys and, while the query only grows, scores only the rows the previous key matched. Every score, and so the order of results, is exactly what it was.
