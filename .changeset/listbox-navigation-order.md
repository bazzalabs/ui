---
'@bazza-ui/react': patch
---

Arrow keys move the highlight faster in large menus whose rows are written as JSX: the menu no longer re-sorts every row by its place in the page on each key press, and keeps that order until rows move. In a 3,000-row menu, ArrowDown takes about a third of the time it did.

When two rows share a `shortcut`, the key still selects the one that registered last. In a data-first list it now selects the later of the two mounted rows in the list's order; it used to select the one that last mounted or changed a part prop. Removing one of them now leaves the key working for the other (it used to stop working).
