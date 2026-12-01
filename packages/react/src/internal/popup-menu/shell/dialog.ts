import { Dialog } from '@base-ui/react/dialog'
import type * as React from 'react'
import type { OverlayKind, OverlayRootProps } from './overlay-shell.js'

/**
 * A menu over the page, modal or not: Base UI's dialog. Its root is read
 * when the shell renders, so a member that doesn't pick this kind doesn't
 * ship Base UI's dialog. Its popup is the member's own, and it has no
 * submenus (CommandMenu has none).
 */
export const DIALOG: OverlayKind = {
  name: 'dialog',
  get Root() {
    return Dialog.Root as unknown as React.ComponentType<OverlayRootProps>
  },
}
