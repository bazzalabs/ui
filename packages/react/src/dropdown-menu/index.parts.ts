// ============================================================================
// Dropdown Menu Parts
// ============================================================================
// Re-exports shared components from internal/popup-menu with dropdown-menu specific
// Root and Trigger components.

// Re-export VirtualItem type from internal/listbox
export type { VirtualItem } from '../internal/listbox/index.js'
// Pure aliases of the canonical resolved-node model (ADR-0001): narrow the
// alias if a family ever needs to diverge — never edit the canonical type.
export type {
  NodeDef,
  PopupMenuNode as Node,
} from '../internal/popup-menu/index.js'
// Re-export shared components from internal/popup-menu
export {
  defineNodes,
  PopupMenuArrow as Arrow,
  PopupMenuBackdrop as Backdrop,
  PopupMenuCheckboxGroup as CheckboxGroup,
  PopupMenuCheckboxGroupValue as CheckboxGroupValue,
  PopupMenuCheckboxItem as CheckboxItem,
  PopupMenuCheckboxItemIndicator as CheckboxItemIndicator,
  PopupMenuEmpty as Empty,
  PopupMenuFocusZone as FocusZone,
  PopupMenuFooter as Footer,
  // Structure
  PopupMenuGroup as Group,
  PopupMenuGroupLabel as GroupLabel,
  PopupMenuGroupValue as GroupValue,
  PopupMenuHeader as Header,
  // Trigger components
  PopupMenuIcon as Icon,
  PopupMenuInput as Input,
  // Items
  PopupMenuItem as Item,
  PopupMenuLinkItem as LinkItem,
  PopupMenuList as List,
  PopupMenuLoading as Loading,
  PopupMenuPopup as Popup,
  // Positioning & Container
  PopupMenuPortal as Portal,
  PopupMenuPositioner as Positioner,
  PopupMenuRadioGroup as RadioGroup,
  PopupMenuRadioGroupValue as RadioGroupValue,
  PopupMenuRadioItem as RadioItem,
  PopupMenuRadioItemIndicator as RadioItemIndicator,
  // Scroll indicators
  PopupMenuScrollDownArrow as ScrollDownArrow,
  PopupMenuScrollUpArrow as ScrollUpArrow,
  PopupMenuSeparator as Separator,
  // Utility
  PopupMenuShortcut as Shortcut,
  // Submenus
  PopupMenuSubmenuRoot as Submenu,
  PopupMenuSubmenuTrigger as SubmenuTrigger,
  PopupMenuSubmenuTriggerIndicator as SubmenuTriggerIndicator,
  PopupMenuSubpage as Subpage,
  PopupMenuSubpageBack as SubpageBack,
  PopupMenuSubpageBackItem as SubpageBackItem,
  PopupMenuSubpageTrigger as SubpageTrigger,
  // Content
  PopupMenuSurface as Surface,
  PopupMenuTree as Tree,
  PopupMenuTreeConnector as TreeConnector,
  PopupMenuTreeItem as TreeItem,
  // Async coordinator hooks
  useAsyncMenuCoordinator,
  useDataList,
  useMaybeAsyncMenuCoordinator,
  useMaybeDataList,
} from '../internal/popup-menu/index.js'
export { useLoader } from '../internal/popup-menu/members.js'
// Dropdown-menu specific components
export {
  createDropdownMenuHandle as createHandle,
  type DropdownMenuHandle as Handle,
} from './handle/handle.js'
export { DropdownMenuRoot as Root } from './root/root.js'
export { DropdownMenuTrigger as Trigger } from './trigger/trigger.js'
