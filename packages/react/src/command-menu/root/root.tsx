'use client'

import type * as React from 'react'
import type {
  GetResolvedIdFn,
  PopupMenuIdScope,
} from '../../internal/popup-menu/index.js'
import {
  LAYER_DIALOG,
  MenuRootInline,
  MenuRootLayer,
  useMenuRoot,
} from '../../internal/popup-menu/members.js'
import { REASONS } from '../../utils/events/index.js'
import { useHotkey } from '../../utils/keybinding/use-hotkey.js'
import type { CommandMenuOpenChangeEventDetails } from '../events.js'

export interface CommandMenuRootProps {
  children: React.ReactNode
  /**
   * Whether the menu is drawn in place, with no popup: its `Surface` renders where the root is, always open.
   * Leave out `Trigger`, `Portal`, `Backdrop` and `Popup`. Nothing closes it (no outside press, no Escape, no focus trap or scroll lock), and it takes no focus as it mounts.
   * `open`, `defaultOpen`, `onOpenChange`, `onOpenChangeComplete`, `hotkey`, `modal` and `getDismissExemptElements` don't apply.
   * Changing it remounts the menu: its search, highlight and open page start over.
   * @default false
   */
  inline?: boolean
  /** Whether the command menu is open. To render an uncontrolled menu, use `defaultOpen` instead. Doesn't apply `inline`. */
  open?: boolean
  /**
   * Whether the command menu is open when it first renders. To render a controlled menu, use `open` instead. Doesn't apply `inline`.
   * @default false
   */
  defaultOpen?: boolean
  /**
   * Called when the command menu opens or closes. The second parameter
   * contains event details, including the reason for the change;
   * `eventDetails.cancel()` keeps the menu as it is. Doesn't apply `inline`.
   */
  onOpenChange?: (
    open: boolean,
    eventDetails: CommandMenuOpenChangeEventDetails,
  ) => void
  /** Called after the open or close animation finishes. Doesn't apply `inline`. */
  onOpenChangeComplete?: (open: boolean) => void
  /**
   * A keyboard shortcut that toggles the menu from anywhere on the page, such as `'mod+k'`.
   * `mod` is Command on Apple platforms and Control elsewhere. It also works while focus is in `CommandMenu.Input`, so the same shortcut closes the menu.
   * Doesn't apply `inline`.
   */
  hotkey?: string
  /**
   * Whether the menu is modal: page scroll is locked and outside elements can't be interacted with while it's open.
   * `'trap-focus'` keeps focus in the menu without locking the page's scroll or covering it.
   * Doesn't apply `inline`.
   * @default true
   */
  modal?: boolean | 'trap-focus'
  /**
   * Whether the menu ignores the user opening or closing it: the trigger is disabled and the `hotkey` does nothing.
   * @default false
   */
  disabled?: boolean
  /**
   * Elements outside the menu that don't dismiss it: pressing one, or moving focus from the menu to one, is no outside press or focus-out. Read when the event happens, so the elements may change over time.
   * On a modal menu, the backdrop takes presses on the elements under it, so the prop only reaches elements stacked above the backdrop.
   * Doesn't apply `inline`.
   */
  getDismissExemptElements?: () => ReadonlyArray<Element | null | undefined>
  /**
   * Computes canonical Resolved IDs for data-first content from the Unresolved Menu Node (definitional facts only).
   * @default encoded surface Definition Path joined with `/`; `idScope="menu"` uses the Definition Key
   * Read once when the menu root mounts — later changes have no effect. To retain the old dot-path default, use `node => node.def.id ?? node.definitionPath.join('.')`. This does not recreate former tree-item ancestry; exact compatibility requires walking `node.parent` and reproducing the old slug/key lineage.
   * @example
   * <CommandMenu.Root getResolvedId={(node) => node.def.id ?? node.definitionPath.join('.')} />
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
}

/**
 * Groups all parts of the command menu.
 * Manages open state and provides popup-menu context to children, or draws
 * the menu in place with `inline`.
 * Doesn't render its own HTML element.
 */
export function CommandMenuRoot(props: CommandMenuRoot.Props) {
  // Two roots, keyed apart: a change of `inline` remounts the menu.
  return props.inline ? (
    <CommandMenuInlineRoot key="inline" {...props} />
  ) : (
    <CommandMenuPopupRoot key="popup" {...props} />
  )
}

/** The settings both roots give their providers. */
function rootSettings(props: CommandMenuRoot.Props) {
  const {
    rangeSelection = true,
    dragSelection = false,
    getAriaSelectionText,
  } = props
  return {
    menuType: 'dropdown',
    rangeSelection,
    dragSelection,
    getAriaSelectionText,
    componentName: 'command-menu',
  } as const
}

/**
 * The menu drawn in place: open for good, with no popup layer, so nothing
 * traps focus or dismisses it, and Tab moves through the page as it lays
 * out. The popup's props don't apply.
 */
function CommandMenuInlineRoot(props: CommandMenuRoot.Props) {
  const { children, disabled, getResolvedId, idScope = 'surface' } = props
  const root = useMenuRoot({
    inline: true,
    open: undefined,
    disabled,
    getResolvedId,
    idScope,
  })
  return (
    <MenuRootInline root={root} {...rootSettings(props)}>
      {children}
    </MenuRootInline>
  )
}

/** The menu in its dialog, opened by its trigger or its `hotkey`. */
function CommandMenuPopupRoot(props: CommandMenuRoot.Props) {
  const {
    children,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    hotkey,
    modal = true,
    disabled,
    getDismissExemptElements,
    getResolvedId,
    idScope = 'surface',
  } = props

  const root = useMenuRoot({
    open: openProp,
    onOpenChange,
    defaultOpen,
    disabled,
    closeOnOutsidePress: 'pointerdown',
    getDismissExemptElements,
    getResolvedId,
    idScope,
  })
  const { store, handleOpenChange } = root

  useHotkey(
    hotkey ?? '',
    () => handleOpenChange(!store.select('open'), REASONS.imperativeAction),
    // allowInInput keeps the hotkey working as a *toggle*: while the menu is
    // open, focus sits in the search input, so the close press must be allowed
    // to fire from an editable target.
    { enabled: !!hotkey && !root.disabled, allowInInput: true },
  )

  return (
    <MenuRootLayer
      root={root}
      {...rootSettings(props)}
      kind={LAYER_DIALOG}
      overlay={{ onOpenChangeComplete, modal }}
      explicitTabBehavior
      tabWithoutZones="inert"
      closeOnOutsidePress="pointerdown"
    >
      {children}
    </MenuRootLayer>
  )
}

export namespace CommandMenuRoot {
  export interface Props extends CommandMenuRootProps {}
  export type ChangeEventDetails = CommandMenuOpenChangeEventDetails
}
