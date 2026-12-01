'use client'

import type { Dialog, DialogRootProps } from '@base-ui/react/dialog'
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import type { OutsidePressMode } from '@bazza-ui/menu-core'
import * as React from 'react'
import type { ListboxStore } from '../../listbox/index.js'
import { popupActionsOf } from '../../listbox/store/ListboxStore.js'
import { useMenuTree } from '../contexts/menu-tree-context.js'
import type { OverlayBackdrop } from './overlay-backdrop.js'
import type { OverlayPopup } from './overlay-popup.js'
import type { OverlayPortal } from './overlay-portal.js'
import type { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import type { OverlayRootChildren } from './overlay-root.js'
import type { OverlayTrigger } from './overlay-trigger.js'
import { markOwnLayer } from './own-layer.js'

/**
 * The parts a kind's popup layer renders, which the shared menu parts
 * (`PopupMenuPortal`, `PopupMenuPositioner`, `PopupMenuPopup`,
 * `PopupMenuBackdrop`, `PopupMenuArrow`, `PopupMenuSubmenuTrigger`) render
 * as their own (UI-774): ours, on our own layer (UI-798: Base UI's
 * popover's are gone).
 */
export interface OverlayParts {
  readonly Portal: typeof OverlayPortal
  readonly Positioner: typeof OverlayPositioner
  readonly Popup: typeof OverlayPopup
  readonly Backdrop: typeof OverlayBackdrop
  readonly Arrow: typeof OverlayArrow
  readonly Trigger: typeof OverlayTrigger
}

/**
 * The parts a dialog kind's popup layer renders, typed as Base UI's
 * dialog's, which CommandMenu's parts take the props of.
 */
export interface OverlayDialogParts {
  readonly Trigger: typeof Dialog.Trigger
  readonly Portal: typeof Dialog.Portal
  readonly Backdrop: typeof Dialog.Backdrop
  readonly Popup: typeof Dialog.Popup
}

/**
 * How a popup layer opens over the page (design §6.1): a `popover` (a menu
 * from a trigger), an `anchored` popover (at a point the member gives, never
 * modal), or a `dialog`. Its root, and our own parts, are read when they
 * render, so a member ships only the root it picks, and our parts only on
 * our own layer.
 */
export interface OverlayKind<RootProps = OverlayRootProps> {
  readonly name: 'popover' | 'anchored' | 'dialog'
  /**
   * The root the kind renders: ours (`OverlayRootOwnProps`), or Base UI's
   * dialog's (`OverlayRootProps`), typed with its own props.
   */
  readonly Root: React.ComponentType<RootProps>
  /** Its modality, when the kind fixes it. */
  readonly modal?: false
  /**
   * The parts its popup layer renders: ours, read when a part renders. The
   * shared parts import none themselves, so a member ships only its kind's.
   * A kind whose popup is the member's own (the dialog's) has none.
   */
  readonly parts?: Partial<OverlayParts>
  /**
   * A dialog kind's parts, which CommandMenu's parts render as their own
   * (`useDialogPart`): Base UI's dialog's (`DIALOG`), or ours
   * (`LAYER_DIALOG`). A seam for the comparisons of the two (UI-800); UI-801
   * removes it.
   */
  readonly dialogParts?: OverlayDialogParts
  /** The kind its submenus open as; left out, its own. */
  readonly submenu?: AnyOverlayKind
  /**
   * Whether it runs on our own layer (`OverlayRoot`): the root's layer then
   * hears presses outside the tree, and the member root's own listener only
   * notes them (`isOnOwnLayer`).
   */
  readonly ownLayer?: true
}

/**
 * A kind whatever its root's props: what a part reads of the popup layer
 * it renders in (its parts, its submenus' kind).
 */
export type AnyOverlayKind = OverlayKind<any>

/** Base UI's dialog root's props (`DIALOG`): what the shell hands it. */
export type OverlayRootProps = Omit<
  DialogRootProps,
  'onOpenChange' | 'actionsRef'
> & {
  onOpenChange: (open: boolean, details: never) => void
  actionsRef: unknown
}

/** The props the shell sets on its kind's root itself. */
type ShellSetProps =
  | 'open'
  | 'onOpenChange'
  | 'onOpenChangeComplete'
  | 'actionsRef'
  | 'children'

/** What a root's layer reads of its menu tree (`ElementRegistry`). */
export interface OverlayTreeElements {
  contains(target: Node): boolean
  isExempt(target: Node): boolean
  claimed(event: Event): boolean
  /**
   * Makes the elements `owns` says it holds the tree's own (its triggers,
   * detached ones too) until the returned function undoes it.
   */
  adopt(owns: (target: Node | null) => boolean): () => void
}

/** The kind of the popup layer its parts render in (`OverlayShell`). */
export const OverlayKindContext = React.createContext<AnyOverlayKind | null>(
  null,
)

/**
 * The kind of the popup layer a part renders in: its shell's. None outside
 * a member's root (the published `PopupMenuProviders` provides none).
 */
export function useMaybeOverlayKind(): AnyOverlayKind | null {
  return React.useContext(OverlayKindContext)
}

/** What a shared part outside a member's root throws (A3, UI-798). */
export const NO_POPUP_LAYER_MESSAGE =
  "PopupMenu parts must be rendered inside a menu's root (`DropdownMenu.Root`, `ContextMenu.Root`, …), which puts its popup layer around them. `PopupMenuProviders` provides no popup layer."

export function useOverlayKind(): AnyOverlayKind {
  const kind = React.useContext(OverlayKindContext)
  if (!kind) throw new Error(NO_POPUP_LAYER_MESSAGE)
  return kind
}

/** The part `name` of the popup layer a shared menu part renders in. */
export function useOverlayPart<Name extends keyof OverlayParts>(
  name: Name,
): OverlayParts[Name] {
  const kind = React.useContext(OverlayKindContext)
  if (!kind) throw new Error(NO_POPUP_LAYER_MESSAGE)
  const part = kind.parts?.[name]
  if (!part) throw new Error(`${name} is not supported by this menu root`)
  return part
}

/**
 * The shell's props: its kind's root's, but those it sets itself, and its
 * own. Our root's own (`OverlayRootOwnProps`) for our kinds, Base UI's
 * dialog root's (`OverlayRootProps`) for `DIALOG`.
 */
export type OverlayShellProps<RootProps = OverlayRootProps> = Omit<
  RootProps,
  ShellSetProps | 'modal' | 'kind' | 'closeOnOutsidePress'
> &
  OverlayShellOwnProps<RootProps>

export interface OverlayShellOwnProps<RootProps> {
  /** How the popup layer opens: a kind on our own layer, or `DIALOG`. */
  kind: OverlayKind<RootProps>
  /** The surface store of the level the layer is the popup of. */
  store: ListboxStore
  open: boolean
  /** The member's adapter of the root's open changes to its root's gate. */
  onOpenChange: (open: boolean, details: never) => void
  /** The consumer's `onOpenChangeComplete`, told after the cleanup. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** The member's own cleanup when the close completes, after the engine's. */
  onCloseComplete?: (() => void) | undefined
  /**
   * The root level's outside press, for a kind on our own layer, whose
   * layer hears it (Base UI's root has its own): the menu's, or the
   * member's own for its layer (`sloppy`, a combobox's).
   */
  closeOnOutsidePress?: OutsidePressMode | undefined
  /** Whether this is the root level, whose layer reads the menu tree. */
  rootLevel?: boolean | undefined
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Its content, or a function of the payload of the trigger it's open
   * from, for a kind whose root takes one (ours).
   */
  children?: OverlayRootChildren<unknown>
}

/**
 * The popup layer of a menu level (a root or a submenu), over the root of
 * its kind, which it provides to the parts inside (`useOverlayPart`). It
 * passes the level's popup actions (`popupActionsOf`), through which the
 * popup completes a close with nothing to animate in the frame it closes
 * (`useCloseInOneFrame`), and owns the work a completed close does, once
 * for every member: the search goes (with `clearSearchOnClose="after-exit"`),
 * then the highlight, the Lists' row widths (`onCloseComplete`) and the
 * subpages (`onPopupCloseComplete`), then the member's own cleanup, then the
 * consumer's `onOpenChangeComplete`.
 *
 * On our own layer (`kind.ownLayer`), the root level's layer takes the
 * member's outside press and the tree's elements (`treeElements`), and the
 * member root's own listener leaves it the press (`isOnOwnLayer`).
 */
export function OverlayShell<RootProps = OverlayRootProps>(
  props: OverlayShellProps<RootProps>,
) {
  const {
    kind,
    store,
    onOpenChangeComplete,
    onCloseComplete,
    modal,
    closeOnOutsidePress,
    rootLevel = false,
    children,
    ...rest
  } = props

  const handleOpenChangeComplete = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        if (store.context.clearSearchOnClose === 'after-exit') {
          store.clearSearch()
          store.setInputActive(false)
        }
        store.clearHighlight()
        store.context.onCloseComplete?.()
        store.context.onPopupCloseComplete?.()
        onCloseComplete?.()
      }
      onOpenChangeComplete?.(nextOpen)
    },
    [store, onOpenChangeComplete, onCloseComplete],
  )

  const ownLayer = kind.ownLayer === true
  useIsoLayoutEffect(() => {
    if (ownLayer) return markOwnLayer(store)
    return undefined
  }, [ownLayer, store])

  // What the root's layer reads of the tree: its popups, a nested tree's
  // too (a press on a trigger the layer doesn't know, a context menu's, or
  // on a backdrop is outside, as Base UI's), what it exempts, and content
  // its popups claim
  const { elements } = useMenuTree()
  const treeElements = React.useMemo<OverlayTreeElements>(
    () => ({
      contains: (target) => elements.popupFor(target) !== null,
      isExempt: (target) => elements.isExempt(target),
      claimed: (event) => elements.claimed(event),
      adopt: (owns) => elements.adopt(owns),
    }),
    [elements],
  )

  // The props it sets on its root, whichever root it is
  const Root = kind.Root as React.ComponentType<Record<string, unknown>>
  return (
    <OverlayKindContext.Provider value={kind}>
      <Root
        {...rest}
        {...(ownLayer
          ? {
              closeOnOutsidePress,
              treeElements: rootLevel ? treeElements : undefined,
            }
          : null)}
        modal={kind.modal ?? modal}
        onOpenChangeComplete={handleOpenChangeComplete}
        actionsRef={popupActionsOf(store)}
      >
        {children}
      </Root>
    </OverlayKindContext.Provider>
  )
}
