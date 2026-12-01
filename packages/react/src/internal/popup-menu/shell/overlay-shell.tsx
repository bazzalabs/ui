'use client'

import { Popover, type PopoverRootProps } from '@base-ui/react/popover'
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import * as React from 'react'
import type { ListboxStore } from '../../listbox/index.js'
import { popupActionsOf } from '../../listbox/store/ListboxStore.js'
import { useMenuTree } from '../contexts/menu-tree-context.js'
import type { OverlayRootChildren } from './overlay-root.js'
import { markOwnLayer } from './own-layer.js'

/**
 * The parts a kind's popup layer renders, which the shared menu parts
 * (`PopupMenuPortal`, `PopupMenuPositioner`, `PopupMenuPopup`,
 * `PopupMenuBackdrop`, `PopupMenuArrow`, `PopupMenuSubmenuTrigger`) render
 * as their own (UI-774): Base UI's popover's, or ours. Typed as Base UI's,
 * whose props the shared parts pass, until the last member switches
 * (decision 3): ours take those props.
 */
export interface OverlayParts {
  readonly Portal: typeof Popover.Portal
  readonly Positioner: typeof Popover.Positioner
  readonly Popup: typeof Popover.Popup
  readonly Backdrop: typeof Popover.Backdrop
  readonly Arrow: typeof Popover.Arrow
  readonly Trigger: typeof Popover.Trigger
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
   * The root the kind renders: Base UI's (`OverlayRootProps`), or ours
   * (`OverlayRootOwnProps`), typed with its own props.
   */
  readonly Root: React.ComponentType<RootProps>
  /** Its modality, when the kind fixes it. */
  readonly modal?: false
  /**
   * The parts its popup layer renders: Base UI's popover's, read when a
   * part renders (those its members render), or ours. The shared parts
   * import none themselves, so a member ships only its kind's. A kind
   * whose popup is the member's own (the dialog's) has none.
   */
  readonly parts?: Partial<OverlayParts>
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

/** Base UI's popover root's props: what the shell hands its root. */
export type OverlayRootProps = Omit<
  PopoverRootProps,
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

// Base UI's kinds, each with the parts of Base UI's popover the members
// that pick it render, read when a part renders: a member ships those
// alone (the shared parts import none)

/** A menu opened from a trigger: Base UI's popover, with every part. */
export const POPOVER: OverlayKind = {
  name: 'popover',
  get Root() {
    return Popover.Root as React.ComponentType<OverlayRootProps>
  },
  parts: {
    get Portal() {
      return Popover.Portal
    },
    get Positioner() {
      return Popover.Positioner
    },
    get Popup() {
      return Popover.Popup
    },
    get Backdrop() {
      return Popover.Backdrop
    },
    get Arrow() {
      return Popover.Arrow
    },
    get Trigger() {
      return Popover.Trigger
    },
  },
}

/**
 * A field's list (Combobox's): Base UI's popover, with no submenus. Its
 * Positioner is the one `Combobox.Positioner` wraps (UI-777's seam); no
 * Trigger (the input anchors it).
 */
export const LIST_POPOVER: OverlayKind = {
  name: 'popover',
  get Root() {
    return Popover.Root as React.ComponentType<OverlayRootProps>
  },
  parts: {
    get Portal() {
      return Popover.Portal
    },
    get Positioner() {
      return Popover.Positioner
    },
    get Popup() {
      return Popover.Popup
    },
    get Backdrop() {
      return Popover.Backdrop
    },
    get Arrow() {
      return Popover.Arrow
    },
  },
}

/**
 * A menu at a point the member gives (a caret): Base UI's popover, never
 * modal, with no backdrop and no submenus (SuggestionMenu).
 */
export const ANCHORED: OverlayKind = {
  name: 'anchored',
  get Root() {
    return Popover.Root as React.ComponentType<OverlayRootProps>
  },
  modal: false,
  parts: {
    get Portal() {
      return Popover.Portal
    },
    get Positioner() {
      return Popover.Positioner
    },
    get Popup() {
      return Popover.Popup
    },
    get Arrow() {
      return Popover.Arrow
    },
  },
}

/** The kind of the popup layer its parts render in (`OverlayShell`). */
export const OverlayKindContext = React.createContext<AnyOverlayKind | null>(
  null,
)

/**
 * The kind of the popup layer a part renders in: its shell's, or
 * `POPOVER` under the published `PopupMenuProviders` (a consumer's own
 * root, around Base UI's `Popover.Root`).
 */
export function useMaybeOverlayKind(): AnyOverlayKind | null {
  return React.useContext(OverlayKindContext)
}

export function useOverlayKind(): AnyOverlayKind {
  const kind = React.useContext(OverlayKindContext)
  if (!kind) {
    throw new Error('PopupMenu parts must be used within a menu root')
  }
  return kind
}

/** The part `name` of the popup layer a shared menu part renders in. */
export function useOverlayPart<Name extends keyof OverlayParts>(
  name: Name,
): OverlayParts[Name] {
  const kind = React.useContext(OverlayKindContext)
  if (!kind) throw new Error('PopupMenu parts must be used within a menu root')
  const part = kind.parts?.[name]
  if (!part) throw new Error(`${name} is not supported by this menu root`)
  return part
}

/**
 * The shell's props: its kind's root's, but those it sets itself, and its
 * own. Base UI's popover root's (`OverlayRootProps`) for its kinds, our
 * root's own (`OverlayRootOwnProps`) for ours (`LAYER_POPOVER`).
 */
export type OverlayShellProps<RootProps = OverlayRootProps> = Omit<
  RootProps,
  ShellSetProps | 'modal' | 'kind' | 'closeOnOutsidePress'
> &
  OverlayShellOwnProps<RootProps>

export interface OverlayShellOwnProps<RootProps> {
  /** How the popup layer opens: `POPOVER`, `ANCHORED` or `DIALOG`. */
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
   * layer hears it (Base UI's root has its own).
   */
  closeOnOutsidePress?: 'click' | 'pointerdown' | undefined
  /** Whether this is the root level, whose layer reads the menu tree. */
  rootLevel?: boolean | undefined
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Its content, or a function of the payload of the trigger it's open
   * from, for a kind whose root takes one (Base UI's popover, ours).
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
