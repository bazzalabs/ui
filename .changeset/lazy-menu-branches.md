---
'@bazza-ui/react': patch
---

Data-first menus get faster with large content: a submenu's or subpage's children are resolved only once something reads them (the branch opens, a deep search reaches it, or a render reads its `nodes`), and content re-supplied in the same order (fresh defs of the same rows) updates the existing nodes without re-resolving the branches no one shows. Opening, searching and toggling items in menus with thousands of rows does a fraction of the work it did. What menus render, their default Resolved IDs and their events don't change. A custom `getResolvedId`, or `idScope: 'menu'`, still resolves the whole menu up front.

Fixes a custom `getResolvedId` that reads `node.parent.id`: a node added by new content now sees its parent's final Resolved ID. Before, it saw the id its parent had at sibling index 0, so a function that also read the parent's `index` could give the node an id that didn't match its parent's.
