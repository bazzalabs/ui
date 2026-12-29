/**
 * Docs-tooling aggregation entry. NOT part of the public API: not listed in
 * package.json `exports` and not a tsdown entry. It exists solely so the docs
 * site's types-meta generator (`apps/site/scripts/build-types-meta.ts`) can
 * traverse all public types under one `@bazza-ui/react` key, replacing the
 * root barrel removed when the package moved to subpath entrypoints.
 */

export * from './combobox/index.js'
export * from './command-menu/index.js'
export * from './context-menu/index.js'
export * from './dropdown-menu/index.js'
// Parts the families export whose props no family entry names: listed here
// so the docs, and the prop identity table (`inline-props.test.tsx`), read
// them under each family's name.
export type {
  PopupMenuGroupValueProps as ContextMenuGroupValueProps,
  PopupMenuGroupValueProps as DropdownMenuGroupValueProps,
  PopupMenuGroupValueProps as SuggestionMenuGroupValueProps,
} from './internal/popup-menu/components/group/group-value.js'
export type {
  PopupMenuTreeProps as ContextMenuTreeProps,
  PopupMenuTreeProps as DropdownMenuTreeProps,
  PopupMenuTreeProps as SuggestionMenuTreeProps,
} from './internal/popup-menu/components/tree/tree.js'
export type {
  PopupMenuTreeConnectorProps as ContextMenuTreeConnectorProps,
  PopupMenuTreeConnectorProps as DropdownMenuTreeConnectorProps,
  PopupMenuTreeConnectorProps as SuggestionMenuTreeConnectorProps,
} from './internal/popup-menu/components/tree/tree-connector.js'
export type {
  PopupMenuTreeItemProps as ContextMenuTreeItemProps,
  PopupMenuTreeItemProps as DropdownMenuTreeItemProps,
  PopupMenuTreeItemProps as SuggestionMenuTreeItemProps,
} from './internal/popup-menu/components/tree/tree-item.js'
export type {
  PopupMenuScrollDownArrowProps as SuggestionMenuScrollDownArrowProps,
  PopupMenuScrollUpArrowProps as SuggestionMenuScrollUpArrowProps,
} from './internal/popup-menu/index.js'
export * from './loaders/index.js'
export * from './select/index.js'
export * from './suggestion-menu/index.js'
