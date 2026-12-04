---
'@bazza-ui/react': patch
---

Add `getDismissExemptElements` to `Select.Root`, `Combobox.Root` and `SuggestionMenu.Root`, as `DropdownMenu.Root`, `ContextMenu.Root` and `CommandMenu.Root` have it: elements outside the menu whose press, or focus moving to them, doesn't close it, read when the event happens. A modal menu's backdrop takes presses on the elements under it, so on a modal `Select` or `Combobox` it only reaches elements stacked above the backdrop. Combobox still exempts its own `InputWrapper`, `Clear` and `Icon`, and SuggestionMenu its host input, alongside the elements you return. Combobox's focus stays in its input, and its input's blur still closes it when focus leaves without a press: a press on an exempt element keeps it open, wherever that press moves focus, but tabbing from its input to one closes it.
