'use client'

import * as React from 'react'
import { OverlayDialogPortal } from '../../internal/popup-menu/members.js'

export interface CommandMenuPortalProps extends OverlayDialogPortal.Props {}
export type CommandMenuPortalState = OverlayDialogPortal.State

/**
 * A portal element that moves the command menu popup to a different part of the DOM.
 */
// Its own component, typed with its own props: an alias of the engine's
// would name a type a consumer's declarations can't reach
export const CommandMenuPortal = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  CommandMenuPortal.Props
>(function CommandMenuPortal(props, forwardedRef) {
  return <OverlayDialogPortal ref={forwardedRef} {...props} />
})

export namespace CommandMenuPortal {
  export type Props = CommandMenuPortalProps
  export type State = CommandMenuPortalState
}
