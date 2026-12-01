'use client'

import { useMergedRefs } from '@base-ui/utils/useMergedRefs'
import * as React from 'react'
import { composeStyle } from '../../../../utils/resolve-state-props.js'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import { useMenuElement } from '../../hooks/use-menu-element.js'
import {
  useFocusOwner,
  useMaybeSubmenuContext,
  useOpenChain,
} from '../../index.js'
import type {
  OverlayBackdropProps,
  OverlayBackdropState,
} from '../../shell/overlay-backdrop.js'
import { useOverlayPart } from '../../shell/overlay-shell.js'

export interface PopupMenuBackdropProps extends OverlayBackdropProps {
  /**
   * Controls when the backdrop becomes visible for submenus.
   * - `"focus"`: Show when the submenu becomes the focus owner (prevents flicker on hover).
   *   If a deeper submenu is open, the backdrop remains visible.
   * - `"open"`: Show as soon as the submenu opens, regardless of focus.
   *
   * @default "focus" for submenus, "open" for root menu
   */
  showOn?: 'focus' | 'open'
}

/**
 * An overlay displayed beneath the popup menu.
 *
 * For submenus with `showOn="focus"` (default), the backdrop visibility follows these rules:
 * - If this submenu is at the end of the open chain (deepest), it must be
 *   the focus owner to show the backdrop (prevents flicker on hover)
 * - If this submenu is in the chain but not at the end (has a deeper submenu open),
 *   the backdrop remains visible
 *
 * With `showOn="open"`, the backdrop shows as soon as the submenu opens.
 *
 * Renders a `<div>` element with `pointer-events: none`.
 */
export const PopupMenuBackdrop = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuBackdrop.Props
>(function PopupMenuBackdrop(props, forwardedRef) {
  const { showOn: showOnProp, ...rest } = props

  const submenuContext = useMaybeSubmenuContext()
  const openChainStore = useOpenChain()
  const focusOwnerStore = useFocusOwner()

  const isSubmenu = submenuContext !== null
  const surfaceId = submenuContext?.childSurfaceId ?? ''

  // Default: "focus" for submenus, "open" for root
  const showOn = showOnProp ?? (isSubmenu ? 'focus' : 'open')

  // Check if this surface is in the open chain
  const isInOpenChain = openChainStore.useState('isOpen', surfaceId)

  // Check if this surface is the last (deepest) in the chain
  const isLastInChain = openChainStore.useState('isLast', surfaceId)

  // Check if this surface is the focus owner
  const isFocusOwner = focusOwnerStore.useState('isOwner', surfaceId)

  // Determine visibility
  let shouldShow = true
  if (isSubmenu) {
    if (showOn === 'open') {
      // Show as soon as submenu is open
      shouldShow = isInOpenChain
    } else {
      // showOn === 'focus'
      if (isLastInChain) {
        // Deepest submenu: only show if we're the focus owner
        shouldShow = isFocusOwner
      } else {
        // Not the deepest: show if we're in the chain (a deeper submenu is open)
        shouldShow = isInOpenChain
      }
    }
  }

  // Get component name for slot attribute
  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(componentName, 'backdrop')

  // A press on a backdrop the consumer made interactive is Base UI's
  // dismissal to handle, not an outside press.
  const backdropRef = useMergedRefs(forwardedRef, useMenuElement('backdrop'))
  const Backdrop = useOverlayPart('Backdrop')

  if (!shouldShow) {
    return null
  }

  // Merge pointer-events: none into style to prevent backdrop from
  // intercepting pointer events meant for the menu
  const style = composeStyle(rest.style, (resolvedStyle) => ({
    pointerEvents: 'none',
    ...resolvedStyle,
  }))

  return (
    <Backdrop
      ref={backdropRef}
      {...(slotAttr ? { [slotAttr]: '' } : {})}
      {...rest}
      style={style}
    />
  )
})

export namespace PopupMenuBackdrop {
  export type Props = PopupMenuBackdropProps
  export type State = OverlayBackdropState
}
