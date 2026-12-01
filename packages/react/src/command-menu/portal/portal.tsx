'use client'

import type { Dialog } from '@base-ui/react/dialog'
import * as React from 'react'
import { useDialogPart } from '../../internal/popup-menu/members.js'

export interface CommandMenuPortalProps extends Dialog.Portal.Props {}
export type CommandMenuPortalState = Dialog.Portal.State

/**
 * A portal element that moves the command menu popup to a different part of the DOM.
 */
export const CommandMenuPortal = React.forwardRef<
  HTMLDivElement,
  CommandMenuPortal.Props
>(function CommandMenuPortal(props, forwardedRef) {
  const DialogPortal = useDialogPart('Portal')
  return <DialogPortal ref={forwardedRef} {...props} />
})

export namespace CommandMenuPortal {
  export type Props = CommandMenuPortalProps
  export type State = CommandMenuPortalState
}
