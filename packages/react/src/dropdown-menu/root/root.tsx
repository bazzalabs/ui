'use client'

import * as React from 'react'
import type { VirtualItem } from '../../internal/listbox/index.js'
import type {
  GetResolvedIdFn,
  PopupMenuDebugOptions,
  PopupMenuHighlightChangeHandler,
  PopupMenuIdScope,
  PopupMenuRootActions,
} from '../../internal/popup-menu/index.js'
import {
  LAYER_POPOVER,
  MenuRootLayer,
  type OverlayRootChildren,
  useMenuRoot,
  useMenuRootActions,
} from '../../internal/popup-menu/members.js'
import type {
  DropdownMenuHighlightChangeEventDetails,
  DropdownMenuOpenChangeEventDetails,
} from '../events.js'
import { type DropdownMenuHandle, overlayHandleOf } from '../handle/handle.js'
import { DropdownMenuRootHandleContext } from './root-handle-context.js'

export interface DropdownMenuRootProps<Payload = unknown> {
  /**
   * Whether the dropdown menu is open.
   * Use for controlled mode.
   */
  open?: boolean

  /**
   * Callback when the open state changes.
   * The second parameter contains event details including the reason for the change.
   */
  onOpenChange?: (
    open: boolean,
    eventDetails: DropdownMenuOpenChangeEventDetails,
  ) => void

  /**
   * Whether the dropdown menu is initially open.
   * Use for uncontrolled mode.
   * @default false
   */
  defaultOpen?: boolean

  /**
   * The id of the trigger the dropdown menu is open from (its `id`), which
   * it's placed against. Use with `open` for controlled mode.
   */
  triggerId?: string | null

  /**
   * The id of the trigger the dropdown menu is initially open from.
   * Use with `defaultOpen` for uncontrolled mode.
   */
  defaultTriggerId?: string | null

  /**
   * A handle from `DropdownMenu.createHandle()`, which ties the menu to
   * triggers with the same `handle` rendered anywhere, outside the root
   * too, and opens and closes it imperatively.
   */
  handle?: DropdownMenuHandle<Payload>

  /**
   * Determines if the dropdown menu enters a modal state when open.
   *
   * - `true`: user interaction is limited to the dropdown menu: document page scroll
   *   is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the dropdown menu, but document page
   *   scroll is not locked and pointer interactions outside of it remain enabled.
   *
   * @default true
   */
  modal?: boolean | 'trap-focus'

  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean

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
  onHighlightChange?: PopupMenuHighlightChangeHandler<DropdownMenuHighlightChangeEventDetails>

  /**
   * When to close the menu on outside interactions (clicking outside or clicking the trigger when open).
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
  actionsRef?: React.RefObject<DropdownMenuRoot.Actions | null>

  /**
   * Computes canonical Resolved IDs for data-first content from the Unresolved Menu Node (definitional facts only).
   * @default encoded surface Definition Path joined with `/`; `idScope="menu"` uses the Definition Key
   * Read once when the menu root mounts — later changes have no effect. To retain the old dot-path default, use `node => node.def.id ?? node.definitionPath.join('.')`. This does not recreate former tree-item ancestry; exact compatibility requires walking `node.parent` and reproducing the old slug/key lineage.
   * @example
   * <DropdownMenu.Root getResolvedId={(node) => node.def.id ?? node.definitionPath.join('.')} />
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

  /**
   * The menu's parts, or a function of the `payload` of the trigger it's
   * open from (`undefined` while it's open from none, or closed).
   */
  children: DropdownMenuRootChildren<Payload>
}

/**
 * A dropdown menu's parts, or a function of the `payload` of the trigger
 * it's open from.
 */
export type DropdownMenuRootChildren<Payload = unknown> =
  | React.ReactNode
  | ((context: { payload: Payload | undefined }) => React.ReactNode)

/**
 * Groups all parts of the dropdown menu.
 * Manages open state and provides context to children.
 * Doesn't render its own HTML element.
 */
export function DropdownMenuRoot<Payload = unknown>(
  props: DropdownMenuRoot.Props<Payload>,
) {
  const {
    open: openProp,
    onOpenChange,
    defaultOpen = false,
    modal = true,
    disabled = false,
    virtualized = false,
    items: itemsProp,
    onHighlightChange,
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
    triggerId,
    defaultTriggerId,
    handle,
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
    disabled,
    getResolvedId,
    idScope,
  })
  useMenuRootActions(root, actionsRef)

  // Its triggers with another handle are detached ones, of another root:
  // said only where it changes, so a menu with no handle adds nothing
  const enclosingHandle = React.useContext(DropdownMenuRootHandleContext)

  // On our own popup layer, its submenus too
  const layer = (
    <MenuRootLayer
      root={root}
      kind={LAYER_POPOVER}
      overlay={{
        onOpenChangeComplete: onOpenChangeCompleteProp,
        modal,
        triggerId,
        defaultTriggerId,
        handle: overlayHandleOf(handle),
        // Its triggers outside it, a handle's, are disabled with it
        disabled: root.disabled,
      }}
      explicitTabBehavior
      menuType="dropdown"
      closeOnOutsidePress={closeOnOutsidePress}
      rangeSelection={rangeSelection}
      dragSelection={dragSelection}
      getAriaSelectionText={getAriaSelectionText}
      debug={debug}
      componentName="dropdown-menu"
    >
      {children as OverlayRootChildren<unknown>}
    </MenuRootLayer>
  )
  return handle === enclosingHandle ? (
    layer
  ) : (
    <DropdownMenuRootHandleContext.Provider
      value={handle as DropdownMenuHandle<unknown> | undefined}
    >
      {layer}
    </DropdownMenuRootHandleContext.Provider>
  )
}

export namespace DropdownMenuRoot {
  export interface Props<Payload = unknown>
    extends DropdownMenuRootProps<Payload> {}
  export type OpenChangeEventDetails = DropdownMenuOpenChangeEventDetails
  export type HighlightChangeEventDetails =
    DropdownMenuHighlightChangeEventDetails
  export type Actions = PopupMenuRootActions
}
