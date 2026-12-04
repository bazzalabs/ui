---
'@bazza-ui/react': minor
---

`CommandMenu.Root` takes `inline`, which draws the menu in place with no popup: its `Surface`, `Input`, `List`, pages and data-first `content` render where the root is, always open. Leave out `Trigger`, `Portal`, `Backdrop` and `Popup`.

- Nothing closes it: choosing a row runs its `onSelect` and keeps the menu, its search and its open page as they were, and a press outside it or `Escape` on its first page does nothing.
- It traps no focus and locks no scroll: `Tab` moves on through the page. It takes no focus as it mounts; give its `Input` `autoFocus` where it should.
- Pages work as in the popup: `Backspace` in an empty page `Input` goes back a page, and so does `Escape`, since there's nothing to close (`closeRootOnEsc` doesn't apply inline). Opening a page focuses its `Input`, and going back focuses the first page's. Data-first subpages and their `asyncNodes` loaders work as in the popup, a page that searches as you type into it included.
- Its first row is highlighted as it mounts, and the best match after each search.
- `open`, `defaultOpen`, `onOpenChange`, `onOpenChangeComplete`, `hotkey`, `modal` and `getDismissExemptElements` don't apply to an inline menu. Changing `inline` remounts the menu.
- It listens for no press outside it: a press on the page costs it nothing.

`@bazza-ui/react/command-menu` now also exports the subpage hooks `DropdownMenu` and `ContextMenu` export: `useSubpageStack`, `useMaybeSubpageStack` and `SubpageStackContextValue` (open a page from code with `openPage(pageId)`, or read the open pages from `stack`), and `useSubpageContext`, `useMaybeSubpageContext` and `SubpageContextValue`.

This replaces holding a menu root open by hand with `@bazza-ui/react/internal/popup-menu` (`usePopupMenuRoot`, `PopupMenuProviders`, `PopupSurfaceIdContext`, `SubpageStackContext`, `DataPopupContext`), which stopped working in 0.1.0-canary.19: a `CommandMenu.Subpage` under such a root throws "Subpage components must be used within a PopupMenu.Popup".
