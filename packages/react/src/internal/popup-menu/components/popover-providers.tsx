'use client'

import { OverlayKindContext, POPOVER } from '../shell/overlay-shell.js'
import {
  PopupMenuProviders as MenuProviders,
  type PopupMenuProvidersProps,
} from './providers.js'

/**
 * The providers a root of a consumer's own puts around Base UI's
 * `Popover.Root` (the published `internal/popup-menu` entry's): the menu's
 * shared parts below render Base UI's popover's parts (`POPOVER`), as
 * they did before they read their kind's. A member's root renders the
 * providers itself, its popup layer's shell giving its kind.
 */
export function PopupMenuProviders(props: PopupMenuProvidersProps) {
  return (
    <OverlayKindContext.Provider value={POPOVER}>
      <MenuProviders {...props} />
    </OverlayKindContext.Provider>
  )
}
