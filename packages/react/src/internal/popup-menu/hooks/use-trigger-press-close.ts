'use client'

import * as React from 'react'
import { REASONS } from '../../../utils/events/index.js'
import { composeHandlers, thenAlways } from '../../../utils/use-part.js'
import type { PopupMenuOpenChangeReason } from '../events.js'

interface TriggerPressCloseParams {
  /** Whether the menu is open, as rendered. */
  isOpen: boolean
  closeAll: (reason?: PopupMenuOpenChangeReason, event?: Event) => void
  closeOnOutsidePress: 'pointerdown' | 'click' | undefined
  /** The consumer's handlers. */
  onPointerDown: React.PointerEventHandler<HTMLButtonElement> | undefined
  onClick: React.MouseEventHandler<HTMLButtonElement> | undefined
}

/**
 * A trigger's press that closes its open menu on `pointerdown`, as an
 * outside press does with `closeOnOutsidePress: 'pointerdown'`. Pass the
 * handlers it returns to Base UI's trigger as the consumer's: each runs the
 * consumer's handler first. The `pointerdown` close is skippable (the
 * consumer's `preventBaseUIHandler()`; the click then toggles the menu shut,
 * as Base UI's does). The click that press fires would reopen the menu
 * through Base UI's toggle, so it's kept from Base UI whatever the consumer's
 * click handler does (`thenAlways`); the consumer's own handler still sees it.
 * A press clears what an earlier one left whatever the consumer does
 * (`thenAlways`), and the triggers pass both handlers to `recordRenderArrival`
 * so a `render` element's skip doesn't leave it either.
 */
export function useTriggerPressClose(params: TriggerPressCloseParams): {
  onPointerDown: React.PointerEventHandler<HTMLButtonElement>
  onClick: React.MouseEventHandler<HTMLButtonElement>
} {
  const { isOpen, closeAll, closeOnOutsidePress, onPointerDown, onClick } =
    params
  // Set by a press that closed the menu, for the click it fires
  const closedByPressRef = React.useRef(false)

  const forgetPress = React.useCallback(() => {
    closedByPressRef.current = false
  }, [])
  const handleOwnPointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (closeOnOutsidePress !== 'pointerdown' || !isOpen) return
      closeAll(REASONS.triggerPress, event.nativeEvent)
      // Only a primary press fires the click the toggle would reopen with
      closedByPressRef.current = event.button === 0
    },
    [closeOnOutsidePress, isOpen, closeAll],
  )
  const handlePointerDown = React.useMemo(
    () =>
      composeHandlers(
        thenAlways(onPointerDown, forgetPress),
        handleOwnPointerDown,
      ),
    // oxlint-disable-next-line bazza/stable-callback-props -- the consumer's own element handler, composed into the trigger's: only its element takes it, and the trigger renders with its props anyway
    [onPointerDown, forgetPress, handleOwnPointerDown],
  )

  // Only a pointer's click (`detail` counts its presses) can be the one the
  // press fired; any other click (a key's) clears the flag and toggles
  const keepClickFromToggle = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const closedByPress = closedByPressRef.current
      closedByPressRef.current = false
      if (!closedByPress || event.detail === 0) return
      event.preventDefault()
      ;(event as { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.()
    },
    [],
  )
  const handleClick = React.useMemo(
    () => thenAlways(onClick, keepClickFromToggle),
    // oxlint-disable-next-line bazza/stable-callback-props -- the consumer's own element handler, composed into the trigger's: only its element takes it, and the trigger renders with its props anyway
    [onClick, keepClickFromToggle],
  )

  return { onPointerDown: handlePointerDown, onClick: handleClick }
}
