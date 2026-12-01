---
'@bazza-ui/react': patch
---

An app's bundler can now drop the parts of other menus it doesn't use. Every component and context the package makes as it loads is marked `/* @__PURE__ */`, so a bundler leaves out the ones an app never renders, even where they share a file in `dist` with the ones it does: a Select app no longer ships DropdownMenu's checkbox items and submenus. Combobox, SuggestionMenu and ContextMenu also no longer ship the open-on-hover code, which only DropdownMenu's and Select's triggers use.

An app rendering a typical menu of each family, bundled from `dist` with rolldown (minified, gzip):

| App | Before | After | Change |
| --- | --- | --- | --- |
| Combobox | 101,744 B | 84,573 B | −17,171 B |
| SuggestionMenu | 100,353 B | 85,106 B | −15,247 B |
| Select | 101,995 B | 88,215 B | −13,780 B |
| CommandMenu | 82,935 B | 74,458 B | −8,477 B |
| ContextMenu | 97,180 B | 94,127 B | −3,053 B |
| DropdownMenu | 97,733 B | 97,891 B | +158 B |
