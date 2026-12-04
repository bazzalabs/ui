// ============================================================================
// Popup Menu: names for members only
// ============================================================================
// Names the menu members need that `index.ts` doesn't export. Not a package
// entry: `index.ts` is `@bazza-ui/react/internal/popup-menu`, and its exports
// don't change. Members import everything else from `index.js`.
// See "Layers" in packages/react/AGENTS.md.

export {
  getRegistration,
  getRequestReason,
  isDataRow,
  type PopupActions,
  popupActionsOf,
} from '../listbox/store/ListboxStore.js'
export {
  type PopupBody,
  PopupBodyContent,
  PopupBodyProviders,
  usePopupBody,
  usePopupStateProps,
} from './components/popup/popup-body.js'
export { useMenuTree } from './contexts/menu-tree-context.js'
export {
  useMaybeMenuSurfaceSettings,
  useMenuSurfaceSettings,
} from './contexts/surface-settings-context.js'
export {
  isLevelDisabled,
  useMaybeMenuSurfaceTier,
  useMenuSurfaceTier,
} from './contexts/surface-tier-context.js'
export { useMaybeSurfaceData } from './data-first/surface-data-context.js'
export type { LoaderState, QueryToken } from './data-first/types.js'
export { useLoader, useLoadersSettled } from './data-first/use-loader.js'
export type { PopupMenuOpenChangeReason } from './events.js'
export { useMenuElement } from './hooks/use-menu-element.js'
export { useTriggerPressClose } from './hooks/use-trigger-press-close.js'
export { isNode } from './layer/dom-environment.js'
export {
  LAYER_ANCHORED,
  LAYER_COVERING_POPOVER,
  LAYER_HOVERLESS_POPOVER,
} from './shell/layer-kinds.js'
export { LAYER_POPOVER } from './shell/layer-kinds-hover.js'
export {
  MenuRootLayer,
  type MenuRootSetup,
  useMenuRoot,
  useMenuRootActions,
} from './shell/menu-root.js'
export { MenuRootInline } from './shell/menu-root-inline.js'
export {
  LAYER_DIALOG,
  OverlayDialogBackdrop,
  OverlayDialogPopup,
  type OverlayDialogPopupState,
  OverlayDialogPortal,
  OverlayDialogTrigger,
} from './shell/overlay-dialog.js'
export {
  createOverlayHandle,
  OverlayHandle,
} from './shell/overlay-handle.js'
export {
  type OverlayPlacementProps,
  OverlayPositioner,
  type OverlayPositionerState,
} from './shell/overlay-positioner.js'
export {
  type OverlayRootChildren,
  useOverlayAnchor,
  useOverlayOpenedByTrigger,
} from './shell/overlay-root.js'
export {
  type OverlayKind,
  OverlayShell,
} from './shell/overlay-shell.js'
export { OverlayTrigger } from './shell/overlay-trigger.js'
export {
  askFromBaseUI,
  askRootOpen,
  mirrorToBaseUI,
} from './store/MenuTreeStore.js'
export { deferToPopup, runDeferredSteps } from './utils/defer-to-popup.js'
