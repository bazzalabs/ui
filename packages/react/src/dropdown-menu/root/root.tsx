'use client'

import type { PopoverRootProps } from '@base-ui/react/popover'
import type { VirtualItem } from '../../internal/listbox/index.js'
import type {
  GetResolvedIdFn,
  PopupMenuDebugOptions,
  PopupMenuHighlightChangeHandler,
  PopupMenuIdScope,
  PopupMenuRootActions,
} from '../../internal/popup-menu/index.js'
import {
  MenuRootLayer,
  type OverlayKind,
  POPOVER,
  useMenuRoot,
  useMenuRootActions,
} from '../../internal/popup-menu/members.js'
import type {
  DropdownMenuHighlightChangeEventDetails,
  DropdownMenuOpenChangeEventDetails,
} from '../events.js'

export interface DropdownMenuRootProps
  extends Omit<
    PopoverRootProps,
    'open' | 'onOpenChange' | 'defaultOpen' | 'actionsRef'
  > {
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
   * @default 'pointerdown'
   */
  closeOnOutsidePress?: 'click' | 'pointerdown'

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
   */
  getAriaSelectionText?: (count: number, checked: boolean) => string

  /**
   * Debug visualization options for submenu interaction heuristics.
   */
  debug?: PopupMenuDebugOptions

  children: React.ReactNode
}

/**
 * Groups all parts of the dropdown menu.
 * Manages open state and provides context to children.
 * Doesn't render its own HTML element.
 */
export function DropdownMenuRoot(props: DropdownMenuRoot.Props) {
  return <DropdownMenuRootOfKind {...props} kind={POPOVER} />
}

/**
 * The dropdown menu's root on the popup layer of `kind`: Base UI's popover
 * (`POPOVER`, today's), or our own, for the comparisons of the two
 * (`own-layer.browser.test.tsx`). Not a part. A seam until UI-785, which
 * removes it: `DropdownMenuRoot` then sets its kind (ours) directly.
 */
export function DropdownMenuRootOfKind<RootProps>(
  props: DropdownMenuRoot.Props & { kind: OverlayKind<RootProps> },
) {
  const {
    kind,
    open: openProp,
    onOpenChange,
    defaultOpen = false,
    modal = true,
    disabled = false,
    virtualized = false,
    items: itemsProp,
    onHighlightChange,
    closeOnOutsidePress = 'pointerdown',
    rangeSelection = true,
    dragSelection = false,
    getAriaSelectionText,
    onOpenChangeComplete: onOpenChangeCompleteProp,
    actionsRef,
    getResolvedId,
    idScope = 'surface',
    debug,
    children,
    ...rest
  } = props

  const root = useMenuRoot({
    open: openProp,
    onOpenChange,
    defaultOpen,
    virtualized,
    items: itemsProp,
    onHighlightChange,
    closeOnOutsidePress,
    disabled,
    getResolvedId,
    idScope,
  })
  useMenuRootActions(root, actionsRef)

  return (
    <MenuRootLayer<RootProps>
      root={root}
      kind={kind}
      overlay={
        {
          ...rest,
          onOpenChangeComplete: onOpenChangeCompleteProp,
          modal,
        } as React.ComponentProps<typeof MenuRootLayer<RootProps>>['overlay']
      }
      explicitTabBehavior
      menuType="dropdown"
      closeOnOutsidePress={closeOnOutsidePress}
      rangeSelection={rangeSelection}
      dragSelection={dragSelection}
      getAriaSelectionText={getAriaSelectionText}
      debug={debug}
      componentName="dropdown-menu"
    >
      {children}
    </MenuRootLayer>
  )
}

export namespace DropdownMenuRoot {
  export interface Props extends DropdownMenuRootProps {}
  export type OpenChangeEventDetails = DropdownMenuOpenChangeEventDetails
  export type HighlightChangeEventDetails =
    DropdownMenuHighlightChangeEventDetails
  export type Actions = PopupMenuRootActions
}
