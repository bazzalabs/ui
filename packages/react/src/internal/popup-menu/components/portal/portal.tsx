'use client'

import * as React from 'react'
import type {
  OverlayPortalProps,
  OverlayPortalState,
} from '../../shell/overlay-portal.js'
import { useOverlayPart } from '../../shell/overlay-shell.js'

export interface PopupMenuPortalProps extends OverlayPortalProps {}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`. Its menu's popup
 * layer's portal.
 */
export const PopupMenuPortal = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuPortal.Props
>(function PopupMenuPortal(props, forwardedRef) {
  const Portal = useOverlayPart('Portal')
  return <Portal ref={forwardedRef} {...props} />
})

export namespace PopupMenuPortal {
  export type Props = PopupMenuPortalProps
  export type State = OverlayPortalState
}
