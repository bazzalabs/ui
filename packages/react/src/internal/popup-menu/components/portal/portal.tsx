'use client'

import { Popover, type PopoverPortalProps } from '@base-ui/react/popover'
import * as React from 'react'
import { useOverlayParts } from '../../shell/overlay-shell.js'

export interface PopupMenuPortalProps extends PopoverPortalProps {}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`. Its menu's popup
 * layer's portal (Base UI's popover's, or ours).
 */
export const PopupMenuPortal = React.forwardRef<
  HTMLDivElement,
  PopupMenuPortal.Props
>(function PopupMenuPortal(props, forwardedRef) {
  const Portal = useOverlayParts()?.Portal ?? Popover.Portal
  return <Portal ref={forwardedRef} {...props} />
})

export namespace PopupMenuPortal {
  export type Props = PopupMenuPortalProps
  export type State = Popover.Portal.State
}
