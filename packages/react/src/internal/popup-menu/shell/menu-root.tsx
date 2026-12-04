'use client'

import * as React from 'react'
import { popupActionsOf } from '../../listbox/store/ListboxStore.js'
import {
  PopupMenuProviders,
  type PopupMenuProvidersProps,
} from '../components/providers.js'
import type { PopupMenuHighlightChangeHandler } from '../events.js'
import {
  type PopupMenuRootActions,
  type UsePopupMenuRootParams,
  type UsePopupMenuRootReturn,
  usePopupMenuRoot,
} from '../hooks/use-popup-menu-root.js'
import {
  askFromBaseUI,
  type BaseUIOpenChangeDetails,
} from '../store/MenuTreeStore.js'
import type {
  OverlayRootChildren,
  OverlayRootOwnProps,
} from './overlay-root.js'
import {
  type OverlayKind,
  OverlayShell,
  type OverlayShellProps,
} from './overlay-shell.js'

// ============================================================================
// Menu root (design §7)
// ============================================================================
// What every menu root (DropdownMenu, ContextMenu, CommandMenu,
// SuggestionMenu, Select, Combobox) sets up the same way: its tree store and
// root surface store (`usePopupMenuRoot`), its controlled `open`, its
// actions, its providers and its popup layer over the overlay shell, which
// tells the root's gate of Base UI's open changes. A member root calls
// `useMenuRoot` (and `useMenuRootActions` when it has an `actionsRef`) and
// renders `MenuRootLayer`, and keeps only what's its own: its overlay kind,
// its anchor, its hotkey, its handle, its value.

export interface UseMenuRootParams<OpenDetails, HighlightDetails>
  extends Omit<UsePopupMenuRootParams, 'onOpenChange' | 'onHighlightChange'> {
  /** The consumer's `open`, controlling the root while it's set. */
  open: boolean | undefined
  /** The consumer's `onOpenChange`, with the member's event details. */
  onOpenChange?:
    | ((open: boolean, eventDetails: OpenDetails) => void)
    | undefined
  /** The consumer's `onHighlightChange`, with the member's event details. */
  onHighlightChange?:
    | PopupMenuHighlightChangeHandler<HighlightDetails>
    | undefined
}

export interface MenuRootSetup extends UsePopupMenuRootReturn {
  /** Whether the root is open: its store's `open`. */
  open: boolean
  /**
   * Base UI's open changes, through the root's gate: a change that doesn't
   * go through cancels Base UI's details, so it skips its dismissal's side
   * effects (`askFromBaseUI`).
   */
  handleBaseUIOpenChange: (
    open: boolean,
    details: BaseUIOpenChangeDetails,
  ) => void
}

/**
 * A menu root's setup: its stores (`usePopupMenuRoot`, which the member's
 * event details reach cast once here), its controlled `open`, synced into
 * the store, and Base UI's adapter.
 */
export function useMenuRoot<OpenDetails, HighlightDetails>(
  params: UseMenuRootParams<OpenDetails, HighlightDetails>,
): MenuRootSetup {
  const {
    open: openProp,
    onOpenChange,
    onHighlightChange,
    ...rootParams
  } = params
  // An inline root (`MenuRootInline`) is open for good: every close a part
  // asks for stays a request no consumer hears, and nothing outside it
  // dismisses it, so it has no exempt elements.
  const { inline = false } = rootParams

  const root = usePopupMenuRoot({
    ...rootParams,
    defaultOpen: inline || rootParams.defaultOpen,
    getDismissExemptElements: inline
      ? undefined
      : rootParams.getDismissExemptElements,
    // The engine reports the member's own details; its type is the member's
    onOpenChange: (inline
      ? undefined
      : onOpenChange) as UsePopupMenuRootParams['onOpenChange'],
    onHighlightChange:
      onHighlightChange as unknown as UsePopupMenuRootParams['onHighlightChange'],
  })
  const { store } = root

  store.useControlledProp('openProp', inline || openProp)
  const open = store.useState('open')

  const handleBaseUIOpenChange = React.useCallback(
    (nextOpen: boolean, details: BaseUIOpenChangeDetails) => {
      askFromBaseUI(store, nextOpen, details)
    },
    [store],
  )

  return { ...root, open, handleBaseUIOpenChange }
}

/**
 * A menu root's `actionsRef`: `close` and `unmount` through the Base UI
 * root's actions (which the popup also uses to complete a close in the frame
 * it closes when nothing animates, `useCloseInOneFrame`), and `setDisabled`.
 * Only the members with an `actionsRef` call it, so the others don't ship it.
 */
export function useMenuRootActions(
  root: MenuRootSetup,
  actionsRef: React.Ref<PopupMenuRootActions> | undefined,
): void {
  const { store, setDisabled } = root
  const popupActionsRef = popupActionsOf(store)
  React.useImperativeHandle(
    actionsRef,
    () => ({
      close: () => {
        popupActionsRef.current?.close()
      },
      unmount: () => {
        popupActionsRef.current?.unmount()
      },
      setDisabled,
    }),
    [setDisabled, popupActionsRef],
  )
}

/** The providers' settings a member gives; the rest are the root's. */
type MenuRootProvidersProps = Omit<
  PopupMenuProvidersProps,
  | 'menuTreeResolver'
  | 'store'
  | 'focusOwnerStore'
  | 'openChainStore'
  | 'disabled'
  | 'depth'
  | 'closeAll'
  | 'registerSurface'
  | 'virtualization'
  | 'inline'
  | 'children'
>

/**
 * A menu root's providers (`PopupMenuProviders`), with the root's stores
 * and the member's settings: around its popup layer (`MenuRootLayer`), or
 * around its content inline (`MenuRootInline`).
 */
export function MenuRootProviders(
  props: MenuRootProvidersProps & {
    root: MenuRootSetup
    inline?: boolean
    children: React.ReactNode
  },
) {
  const { root, children, ...providers } = props
  return (
    <PopupMenuProviders
      {...providers}
      menuTreeResolver={root.menuTreeResolver}
      store={root.store}
      focusOwnerStore={root.focusOwnerStore}
      openChainStore={root.openChainStore}
      disabled={root.disabled}
      depth={0}
      closeAll={root.closeAll}
      registerSurface={root.registerSurface}
      virtualization={root.virtualization}
    >
      {children}
    </PopupMenuProviders>
  )
}

export interface MenuRootLayerProps<RootProps = OverlayRootOwnProps>
  extends MenuRootProvidersProps {
  /** The root's setup (`useMenuRoot`). */
  root: MenuRootSetup
  /**
   * How the popup layer opens: a kind on our own layer (`LAYER_POPOVER`,
   * `LAYER_COVERING_POPOVER`, `LAYER_ANCHORED`, `LAYER_DIALOG`).
   */
  kind: OverlayKind<RootProps>
  /**
   * The popup layer's own props: the consumer's Base UI root props, `modal`,
   * `onOpenChangeComplete`, the member's `onCloseComplete`.
   */
  overlay?: Omit<
    OverlayShellProps<RootProps>,
    'kind' | 'store' | 'open' | 'onOpenChange' | 'children'
  >
  /**
   * The member's own adapter of Base UI's open changes, when it keeps some
   * from being asked (Combobox, while its input has focus); the root's
   * (`handleBaseUIOpenChange`) otherwise.
   */
  onBaseUIOpenChange?: OverlayShellProps<RootProps>['onOpenChange'] | undefined
  /** Rendered inside the providers, beside the popup layer. */
  beside?: React.ReactNode
  /**
   * The popup layer's content, or a function of the payload of the trigger
   * it's open from (`OverlayShell`'s `children`).
   */
  children: OverlayRootChildren<unknown>
}

/**
 * A menu root's providers (`PopupMenuProviders`, with the root's stores and
 * settings) around its popup layer (`OverlayShell`, open with the root's
 * store, telling Base UI's changes to its gate).
 */
export function MenuRootLayer<RootProps = OverlayRootOwnProps>(
  props: MenuRootLayerProps<RootProps>,
) {
  const {
    root,
    kind,
    overlay,
    onBaseUIOpenChange = root.handleBaseUIOpenChange,
    beside,
    children,
    ...providers
  } = props
  return (
    <MenuRootProviders {...providers} root={root}>
      {beside}
      <OverlayShell<RootProps>
        {...(overlay as OverlayShellProps<RootProps>)}
        kind={kind}
        store={root.store}
        open={root.open}
        onOpenChange={onBaseUIOpenChange}
        // Its layer, on our own, hears the member's outside press (the
        // layer's own when the member gives one, else the menu's) and reads
        // the tree
        closeOnOutsidePress={
          overlay?.closeOnOutsidePress ??
          providers.closeOnOutsidePress ??
          'pointerdown'
        }
        rootLevel
      >
        {children}
      </OverlayShell>
    </MenuRootProviders>
  )
}
