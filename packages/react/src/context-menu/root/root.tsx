'use client'

import * as React from 'react'
import type { VirtualItem } from '../../internal/listbox/index.js'
import type {
  GetResolvedIdFn,
  PopupMenuDebugOptions,
  PopupMenuHighlightChangeHandler,
  PopupMenuIdScope,
  PopupMenuRootActions,
  VirtualAnchor,
} from '../../internal/popup-menu/index.js'
import {
  LAYER_COVERING_POPOVER,
  MenuRootLayer,
  useMenuRoot,
  useMenuRootActions,
} from '../../internal/popup-menu/members.js'
import { REASONS } from '../../utils/events/index.js'
import type {
  ContextMenuHighlightChangeEventDetails,
  ContextMenuOpenChangeEventDetails,
} from '../events.js'

export interface ContextMenuRootProps {
  /**
   * Whether the context menu is open.
   * Use for controlled mode.
   */
  open?: boolean

  /**
   * Callback when the open state changes.
   * The second parameter contains event details including the reason for the change.
   */
  onOpenChange?: (
    open: boolean,
    eventDetails: ContextMenuOpenChangeEventDetails,
  ) => void

  /**
   * Whether the context menu is initially open.
   * Use for uncontrolled mode.
   * @default false
   */
  defaultOpen?: boolean

  /**
   * Whether virtualization mode is enabled.
   * When true, items should provide an explicit `index` prop and
   * the `items` prop should be provided for navigation to work correctly.
   * @default false
   */
  virtualized?: boolean

  /**
   * Pre-registered items for virtualization.
   * When provided with `virtualized={true}`, this allows navigation to work
   * for items that aren't currently mounted in the DOM.
   */
  items?: VirtualItem[]

  /**
   * Callback when the highlighted item changes.
   * Useful for synchronizing with a virtualizer (e.g., scrollToIndex) or other UI state.
   * `id` is first. `node` is the resolved menu node carrying the highlighted ID, looked up in the menu's data-first tree — `null` when the highlight clears or when no data-first node carries that ID (e.g. JSX-defined rows). A JSX row that shares an ID with a data-first node yields that node; Resolved IDs are expected to be unique per menu.
   * The fourth parameter contains event details including the reason for the change.
   */
  onHighlightChange?: PopupMenuHighlightChangeHandler<ContextMenuHighlightChangeEventDetails>

  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean

  /**
   * Determines if the context menu enters a modal state when open.
   *
   * - `true`: user interaction is limited to the menu: document page scroll
   *   is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   *
   * @default true
   */
  modal?: boolean

  /**
   * When to close the menu on outside interactions.
   * - `'pointerdown'`: Close immediately when pointer is pressed outside (default)
   * - `'click'`: Close when a full click (pointerdown + pointerup) occurs outside
   *
   * A touch outside closes it as it taps, or moves away, in either mode, so
   * starting to scroll the page outside it doesn't close it.
   * @default 'pointerdown'
   */
  closeOnOutsidePress?: 'click' | 'pointerdown'

  /**
   * Elements outside the menu that don't dismiss it: pressing one, or moving focus from the menu to one, is no outside press or focus-out. Read when the event happens, so the elements may change over time.
   * On a modal menu, the backdrop takes presses on the elements under it, so the prop only reaches elements stacked above the backdrop.
   */
  getDismissExemptElements?: () => ReadonlyArray<Element | null | undefined>

  /**
   * Event handler called after any open/close animations have completed.
   * When `clearSearchOnClose="after-exit"` is set on Surface, the search
   * will be cleared before this callback is invoked.
   */
  onOpenChangeComplete?: (open: boolean) => void

  /**
   * A ref to imperative actions.
   * - `close`: closes the menu imperatively.
   * - `unmount`: unmounts the popup imperatively (when keep-mounted mode is enabled).
   * - `setDisabled`: enables/disables the menu imperatively.
   */
  actionsRef?: React.RefObject<ContextMenuRoot.Actions | null>

  /**
   * - Otherwise, use the row's full definition path (`definitionPath`) — identical in
   *   browse and deep-search contexts
   */

  /**
   * Computes canonical Resolved IDs for data-first content from the Unresolved Menu Node (definitional facts only).
   * @default encoded surface Definition Path joined with `/`; `idScope="menu"` uses the Definition Key
   * Read once when the menu root mounts — later changes have no effect. To retain the old dot-path default, use `node => node.def.id ?? node.definitionPath.join('.')`. This does not recreate former tree-item ancestry; exact compatibility requires walking `node.parent` and reproducing the old slug/key lineage.
   * @example
   * <ContextMenu.Root getResolvedId={(node) => node.def.id ?? node.definitionPath.join('.')} />
   */
  getResolvedId?: GetResolvedIdFn
  /** Definition Key uniqueness scope. Read once when the menu root mounts. @default 'surface' */
  idScope?: PopupMenuIdScope

  /**
   * Whether shift-clicking a checkbox item (or pressing Shift+Enter on the
   * highlighted one) sets every checkbox item between it and the last
   * checkbox item you interacted with to the same checked state. Also
   * enables the keyboard span: hold Shift while moving the highlight, release
   * Shift to apply.
   * @default true
   */
  rangeSelection?: boolean
  /**
   * Lets the user press a checkbox item and drag across others to set them all
   * to the pressed item's new state. Off by default. `'keep'` keeps rows set
   * once the pointer has reached them; `'rubber-band'` returns rows outside the
   * current span to their previous state. Mouse and pen only.
   * @default false
   */
  dragSelection?: false | 'keep' | 'rubber-band'
  /**
   * Returns the text announced to screen readers after a range or drag
   * selection changes rows, for localization. `count` is the number of rows
   * changed and `checked` the state they were set to. Defaults to English
   * ("3 items checked", "1 item unchecked").
   * Define it outside the component, or memoize it: a new function changes the
   * menu's settings, which renders its parts again.
   */
  getAriaSelectionText?: (count: number, checked: boolean) => string

  /**
   * Debug visualization options for submenu interaction heuristics.
   */
  debug?: PopupMenuDebugOptions

  children: React.ReactNode
}

/**
 * Internal context for ContextMenu-specific state.
 * Used by Trigger to set the virtual anchor position.
 */
interface ContextMenuInternalContextValue {
  /** Set the virtual anchor position (called by Trigger on right-click) */
  setAnchorPosition: (x: number, y: number, isTouchEvent?: boolean) => void
  /** Open the menu */
  openMenu: (event: Event) => void
  /** Whether the menu is disabled */
  disabled: boolean
  /** Whether the menu is open */
  open: boolean
}

const ContextMenuInternalContext =
  /* @__PURE__ */ React.createContext<ContextMenuInternalContextValue | null>(
    null,
  )

export function useContextMenuInternal(): ContextMenuInternalContextValue {
  const context = React.useContext(ContextMenuInternalContext)
  if (!context) {
    throw new Error(
      'ContextMenu components must be used within a ContextMenu.Root',
    )
  }
  return context
}

/**
 * Creates a virtual anchor at a specific point for positioning.
 */
function createVirtualAnchor(
  x: number,
  y: number,
  isTouchEvent = false,
): VirtualAnchor {
  // Touch events use a larger anchor for better UX
  const size = isTouchEvent ? 10 : 0
  return {
    getBoundingClientRect() {
      return DOMRect.fromRect({
        width: size,
        height: size,
        x,
        y,
      })
    },
  }
}

/**
 * Groups all parts of the context menu.
 * Manages open state and provides context to children.
 * Doesn't render its own HTML element.
 */
export function ContextMenuRoot(props: ContextMenuRoot.Props) {
  const {
    open: openProp,
    onOpenChange,
    defaultOpen = false,
    virtualized = false,
    items: itemsProp,
    onHighlightChange,
    disabled: disabledProp = false,
    modal = true,
    closeOnOutsidePress = 'pointerdown',
    getDismissExemptElements,
    rangeSelection = true,
    dragSelection = false,
    getAriaSelectionText,
    onOpenChangeComplete: onOpenChangeCompleteProp,
    actionsRef,
    getResolvedId,
    idScope = 'surface',
    debug,
    children,
  } = props

  const root = useMenuRoot({
    open: openProp,
    onOpenChange,
    defaultOpen,
    virtualized,
    items: itemsProp,
    onHighlightChange,
    closeOnOutsidePress,
    getDismissExemptElements,
    disabled: disabledProp,
    getResolvedId,
    idScope,
  })
  useMenuRootActions(root, actionsRef)
  const { open, handleOpenChange, disabled: menuDisabled } = root

  // Virtual anchor state (position where menu appears)
  const [virtualAnchor, setVirtualAnchor] = React.useState<VirtualAnchor>(() =>
    createVirtualAnchor(0, 0),
  )

  // Set anchor position (called by Trigger on right-click/long-press)
  const setAnchorPosition = React.useCallback(
    (x: number, y: number, isTouchEvent = false) => {
      setVirtualAnchor(createVirtualAnchor(x, y, isTouchEvent))
    },
    [],
  )

  // Open the menu (called by Trigger on right-click/long-press); the close
  // policy refuses it while the menu is disabled
  const openMenu = React.useCallback(
    (event: Event) => {
      handleOpenChange(true, REASONS.triggerContextMenu, event)
    },
    [handleOpenChange],
  )

  // Internal context for Trigger
  const internalContextValue: ContextMenuInternalContextValue = React.useMemo(
    () => ({
      setAnchorPosition,
      openMenu,
      disabled: menuDisabled,
      open,
    }),
    [setAnchorPosition, openMenu, menuDisabled, open],
  )

  // On our own popup layer, its backdrop covering the page while it's
  // modal; its submenus on our own layer too
  return (
    <ContextMenuInternalContext.Provider value={internalContextValue}>
      <MenuRootLayer
        root={root}
        kind={LAYER_COVERING_POPOVER}
        overlay={{ onOpenChangeComplete: onOpenChangeCompleteProp, modal }}
        explicitTabBehavior
        virtualAnchor={virtualAnchor}
        menuType="context"
        closeOnOutsidePress={closeOnOutsidePress}
        rangeSelection={rangeSelection}
        dragSelection={dragSelection}
        getAriaSelectionText={getAriaSelectionText}
        componentName="context-menu"
        debug={debug}
      >
        {children}
      </MenuRootLayer>
    </ContextMenuInternalContext.Provider>
  )
}

export namespace ContextMenuRoot {
  export interface Props extends ContextMenuRootProps {}
  export type OpenChangeEventDetails = ContextMenuOpenChangeEventDetails
  export type HighlightChangeEventDetails =
    ContextMenuHighlightChangeEventDetails
  export type Actions = PopupMenuRootActions
}
