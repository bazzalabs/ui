---
'@bazza-ui/react': minor
---

Add `defineNodes` for data-first `content`, on `DropdownMenu`, `ContextMenu`, `CommandMenu`, `SuggestionMenu` and `Combobox` (and from `@bazza-ui/react/internal/popup-menu`). It checks each node against the definition of its own kind: a field that kind doesn't have (an `href` on an `item`, a `render` on a `subpage`, a `minQueryLength` on a static loader) is a type error at that field, in groups, submenus, subpages and tree items too, and each `render` callback gets its parameters' types. It returns its argument as it is, keeping its literal types, so the result can be passed as `content` or nested in another node's `nodes`. Unlike an array annotated as `NodeDef[]`, it also checks nodes a `.map()` builds. Its result is a literal tuple: annotate it `NodeDef[]` when the array changes later.

```tsx
const content = DropdownMenu.defineNodes([
  { kind: 'item', value: 'Copy', render: ({ props }) => <DropdownMenu.Item {...props}>Copy</DropdownMenu.Item> },
  { kind: 'separator', id: 'separator' },
])
```
