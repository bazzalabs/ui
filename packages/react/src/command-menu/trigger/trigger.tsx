'use client'

import { useMergedRefs } from '@base-ui/utils/useMergedRefs'
import * as React from 'react'
import {
  OverlayDialogTrigger,
  useMaybeMenuSurfaceSettings,
  useMenuElement,
} from '../../internal/popup-menu/members.js'

export interface CommandMenuTriggerProps
  extends Omit<OverlayDialogTrigger.Props, 'handle' | 'payload'> {}
export type CommandMenuTriggerState = OverlayDialogTrigger.State

/**
 * A button that opens the command menu.
 */
export const CommandMenuTrigger = /* @__PURE__ */ React.forwardRef<
  HTMLButtonElement,
  CommandMenuTrigger.Props
>(function CommandMenuTrigger(props, forwardedRef) {
  const { disabled, ...rest } = props
  // The root level's `disabled`, rendered with the root.
  const menuDisabled = useMaybeMenuSurfaceSettings()?.disabled
  const isDisabled = disabled || menuDisabled || false
  const triggerRef = useMergedRefs(forwardedRef, useMenuElement('trigger'))

  return (
    <OverlayDialogTrigger
      ref={triggerRef}
      {...rest}
      // Never a detached trigger (UI-700 decision 4): a Base UI dialog
      // `handle` or `payload` given anyway, untyped, goes nowhere
      handle={undefined}
      payload={undefined}
      disabled={isDisabled}
      data-command-menu-trigger=""
    />
  )
})

export namespace CommandMenuTrigger {
  export interface Props extends CommandMenuTriggerProps {}
  export type State = CommandMenuTriggerState
}
