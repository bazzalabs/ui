---
'@bazza-ui/react': patch
---

Data-first menu parts read their popup's data from the menu itself and their Surface's data from a context of their own, instead of `DataPopupContext` and `DataSurfaceContext`. Both contexts are still provided with the same values. If you render your own `DataPopupContext.Provider` or `DataSurfaceContext.Provider` inside a menu, your own code still reads its value, but the menu's parts no longer use it: a data-first Surface and its List no longer register their data or publish their resolved nodes into your provider, and a List under your `DataSurfaceContext.Provider` no longer becomes a data-first List.
