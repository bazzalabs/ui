'use client'

import { Popover, type PopoverRootProps } from '@base-ui/react/popover'
import * as React from 'react'
import type { ListboxStore } from '../../listbox/index.js'
import { popupActionsOf } from '../../listbox/store/ListboxStore.js'

/**
 * How a popup layer opens over the page (design §6.1): a `popover` (a menu
 * from a trigger), an `anchored` popover (at a point the member gives, never
 * modal), or a `dialog`. Phase 4 implements each over a Base UI root, read
 * when the shell renders, so a member ships only the root it picks.
 */
export interface OverlayKind {
  readonly name: 'popover' | 'anchored' | 'dialog'
  /** The Base UI root the kind renders. */
  readonly Root: React.ComponentType<OverlayRootProps>
  /** Its modality, when the kind fixes it. */
  readonly modal?: false
}

/** What the shell hands the kind's Base UI root. */
export type OverlayRootProps = Omit<
  PopoverRootProps,
  'onOpenChange' | 'actionsRef'
> & {
  onOpenChange: (open: boolean, details: never) => void
  actionsRef: unknown
}

/** A menu opened from a trigger: Base UI's popover. */
export const POPOVER: OverlayKind = {
  name: 'popover',
  get Root() {
    return Popover.Root as React.ComponentType<OverlayRootProps>
  },
}

/** A menu at a point the member gives (a caret): a popover, never modal. */
export const ANCHORED: OverlayKind = {
  name: 'anchored',
  get Root() {
    return Popover.Root as React.ComponentType<OverlayRootProps>
  },
  modal: false,
}

export interface OverlayShellProps
  extends Omit<
    PopoverRootProps,
    'open' | 'onOpenChange' | 'onOpenChangeComplete' | 'actionsRef'
  > {
  /** How the popup layer opens: `POPOVER`, `ANCHORED` or `DIALOG`. */
  kind: OverlayKind
  /** The surface store of the level the layer is the popup of. */
  store: ListboxStore
  open: boolean
  /** The member's adapter of Base UI's open changes to its root's gate. */
  onOpenChange: (open: boolean, details: never) => void
  /** The consumer's `onOpenChangeComplete`, told after the cleanup. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** The member's own cleanup when the close completes, after the engine's. */
  onCloseComplete?: (() => void) | undefined
}

/**
 * The popup layer of a menu level (a root or a submenu), over the Base UI
 * root of its kind. It passes the level's popup actions (`popupActionsOf`),
 * through which the popup completes a close with nothing to animate in the
 * frame it closes (`useCloseInOneFrame`), and owns the work a completed
 * close does, once for every member: the search goes (with
 * `clearSearchOnClose="after-exit"`), then the highlight, the Lists' row
 * widths (`onCloseComplete`) and the subpages (`onPopupCloseComplete`), then
 * the member's own cleanup, then the consumer's `onOpenChangeComplete`.
 */
export function OverlayShell(props: OverlayShellProps) {
  const {
    kind,
    store,
    onOpenChangeComplete,
    onCloseComplete,
    modal,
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

  const { Root } = kind
  return (
    <Root
      {...rest}
      modal={kind.modal ?? modal}
      onOpenChangeComplete={handleOpenChangeComplete}
      actionsRef={popupActionsOf(store)}
    >
      {children}
    </Root>
  )
}
