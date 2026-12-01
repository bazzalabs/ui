import { Dialog } from '@base-ui/react/dialog'
import type * as React from 'react'
import {
  type OverlayDialogParts,
  type OverlayKind,
  type OverlayRootProps,
  useMaybeOverlayKind,
} from './overlay-shell.js'

/**
 * A menu over the page, modal or not: Base UI's dialog. Its root and its
 * parts are read when they render, so a member that doesn't pick this kind
 * doesn't ship Base UI's dialog. Its popup is the member's own, over its
 * dialog part, and it has no submenus (CommandMenu has none).
 */
export const DIALOG: OverlayKind = {
  name: 'dialog',
  get Root() {
    return Dialog.Root as unknown as React.ComponentType<OverlayRootProps>
  },
  dialogParts: {
    get Trigger() {
      return Dialog.Trigger
    },
    get Portal() {
      return Dialog.Portal
    },
    get Backdrop() {
      return Dialog.Backdrop
    },
    get Popup() {
      return Dialog.Popup
    },
  },
}

/**
 * The dialog part `name` of the popup layer a CommandMenu part renders in
 * (its kind's `dialogParts`); outside its root (a trigger detached with a
 * Base UI handle), Base UI's, as before the seam (UI-800; UI-801 removes
 * it).
 */
export function useDialogPart<Name extends keyof OverlayDialogParts>(
  name: Name,
): OverlayDialogParts[Name] {
  const parts = useMaybeOverlayKind()?.dialogParts
  return (parts ?? (DIALOG.dialogParts as OverlayDialogParts))[name]
}
