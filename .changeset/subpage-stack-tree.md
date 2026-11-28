---
'@bazza-ui/react': patch
---

Menu parts read a popup's subpages (which page is open, and how to go back) from the menu itself instead of `SubpageStackContext` and `SubpageContext`. Both contexts are still provided with the same values. If you render your own `SubpageStackContext.Provider` or `SubpageContext.Provider` inside a menu, your own code still reads its value, but the menu's subpage triggers, back parts and surfaces below it no longer navigate or show pages through it.
