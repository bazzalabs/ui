'use client'

import * as React from 'react'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import type {
  OverlayArrowProps,
  OverlayArrowState,
} from '../../shell/overlay-positioner.js'
import { useOverlayPart } from '../../shell/overlay-shell.js'

export interface PopupMenuArrowProps extends OverlayArrowProps {}

/**
 * An optional arrow element to render alongside the popup menu.
 * This can be used to help visually link the trigger with the popup.
 * Must be rendered inside `Popup`.
 * Renders a `<div>` element.
 */
export const PopupMenuArrow = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuArrowProps
>(function PopupMenuArrow(props, forwardedRef) {
  // Get component name for slot attribute
  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(componentName, 'arrow')
  const Arrow = useOverlayPart('Arrow')

  return (
    <Arrow
      ref={forwardedRef}
      {...(slotAttr ? { [slotAttr]: '' } : {})}
      {...props}
    />
  )
})

export namespace PopupMenuArrow {
  export type Props = PopupMenuArrowProps
  export type State = OverlayArrowState
}
