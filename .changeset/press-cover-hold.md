---
'@bazza-ui/react': patch
---

A modal menu closed by a press on the page keeps its cover until that press is over, so the press's click lands on the cover. Inside a modal Base UI `Dialog`, that press closes the menu alone, as it did before the menus moved onto our own popup layer.
