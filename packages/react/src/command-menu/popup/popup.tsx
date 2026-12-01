'use client'

import type { Dialog } from '@base-ui/react/dialog'
import { useMergedRefs } from '@base-ui/utils/useMergedRefs'
import * as React from 'react'
import {
  PopupBodyContent,
  PopupBodyProviders,
  runDeferredSteps,
  useDialogPart,
  useMenuSurfaceTier,
  usePopupBody,
  usePopupStateProps,
} from '../../internal/popup-menu/members.js'
import type { ComponentRenderFn } from '../../utils/types.js'
import { recordRenderArrival, thenAlways } from '../../utils/use-part.js'

export interface CommandMenuPopupState extends Dialog.Popup.State {
  /**
   * Whether any non-root subpage is currently open.
   */
  hasOpenSubpage: boolean

  /**
   * Active subpage ID, or null when the root surface is active.
   */
  subpageId: string | null
}

export interface CommandMenuPopupProps
  extends Omit<Dialog.Popup.Props, 'className' | 'render'> {
  /**
   * CSS class applied to the element, or a function that
   * returns a class based on the component's state.
   */
  className?: string | ((state: CommandMenuPopupState) => string)

  /**
   * Allows replacing the popup element with a custom element.
   * The render state includes dialog popup + subpage navigation state.
   */
  render?:
    | React.ReactElement
    | ComponentRenderFn<
        React.HTMLAttributes<HTMLElement>,
        CommandMenuPopupState
      >
}

/**
 * A container for the command menu contents.
 * Wraps Dialog.Popup with popup-menu subpage and data providers.
 */
export const CommandMenuPopup = React.forwardRef<
  HTMLDivElement,
  CommandMenuPopup.Props
>(function CommandMenuPopup(props, forwardedRef) {
  const {
    children,
    className: classNameProp,
    render: renderProp,
    ...rest
  } = props

  const tier = useMenuSurfaceTier()
  // The popup's surface id: its root level's, which its Surface has too.
  const { surfaceId } = tier
  // What every popup does: its subpages, its element's registration, its
  // close in one frame, its press claim.
  const { subpages, registerPopup, observeClose, claimPress } = usePopupBody(
    tier,
    surfaceId,
    rest.onPointerDownCapture,
  )
  const popupRef = useMergedRefs(forwardedRef, registerPopup, observeClose)
  const { isSubpageNavigating, hasOpenSubpage, subpageId } = subpages

  const toPopupState = React.useCallback(
    (baseState: Dialog.Popup.State): CommandMenuPopupState => ({
      ...baseState,
      hasOpenSubpage,
      subpageId,
    }),
    [hasOpenSubpage, subpageId],
  )
  const { className, render } = usePopupStateProps(
    classNameProp,
    renderProp,
    toPopupState,
  )

  // A keyboard span's or a drag press's Escape on the popup's content,
  // which a document listener held for after the consumer's handlers
  // (`deferToPopup`): it cancels the gesture whatever the consumer's handler
  // here does (`thenAlways`).
  const handleKeyDown = thenAlways(rest.onKeyDown, runDeferredSteps)
  const DialogPopup = useDialogPart('Popup')

  return (
    <PopupBodyProviders surfaceId={surfaceId} subpages={subpages}>
      <DialogPopup
        ref={popupRef}
        className={className}
        render={recordRenderArrival(render, {
          onPointerDownCapture: claimPress,
          onKeyDown: handleKeyDown,
        })}
        data-command-menu-popup=""
        data-navigating={isSubpageNavigating ? '' : undefined}
        data-has-open-subpage={hasOpenSubpage ? '' : undefined}
        {...rest}
        onPointerDownCapture={claimPress}
        onKeyDown={handleKeyDown}
      >
        <PopupBodyContent>{children}</PopupBodyContent>
      </DialogPopup>
    </PopupBodyProviders>
  )
})

export namespace CommandMenuPopup {
  export type Props = CommandMenuPopupProps
  export type State = CommandMenuPopupState
}
