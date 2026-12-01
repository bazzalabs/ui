---
'@bazza-ui/react': patch
---

Client modules carry `'use client'` again, so a React Server Component can import every entry and render a menu directly. A Server Component can also use the values the entries export: the data attributes and CSS variables, `createHandle`, `defineNodes`, `commandScore`, `defaultFilter`, `isApplePlatform` and the loaders' `toAsyncLoaderResult` helpers.
