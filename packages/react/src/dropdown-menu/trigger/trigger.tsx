'use client'

import { useRender } from '@base-ui/react/use-render'
import * as React from 'react'
import {
  useMenuElement,
  useMenuSurfaceSettings,
  useMenuSurfaceTier,
  useOverlayPart,
  useTriggerPressClose,
} from '../../internal/popup-menu/members.js'
import { mergeElementProps } from '../../utils/merge-element-props.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../utils/types.js'
import { recordRenderArrival } from '../../utils/use-part.js'
import { DropdownMenuTriggerDataAttributes } from './trigger.data-attrs.js'

export { DropdownMenuTriggerDataAttributes }

export interface DropdownMenuTriggerState extends Record<string, unknown> {
  /**
   * Whether the dropdown menu is open.
   */
  open: boolean
  /**
   * Whether the trigger is disabled.
   */
  disabled: boolean
}

export interface DropdownMenuTriggerProps
  extends ComponentProps<'button', DropdownMenuTrigger.State> {
  /**
   * Whether the trigger is disabled.
   */
  disabled?: boolean
  /**
   * Whether the menu opens when hovering the trigger.
   * @default false
   */
  openOnHover?: boolean
  /**
   * Delay before opening on hover (in milliseconds).
   * Only applies when `openOnHover` is true.
   * @default 100
   */
  delay?: number
  /**
   * Delay before closing when pointer leaves (in milliseconds).
   * Only applies when `openOnHover` is true.
   * @default 0
   */
  closeDelay?: number
}

const stateAttributesMapping = {
  open: (value: unknown): Record<string, string> | null =>
    value ? { [DropdownMenuTriggerDataAttributes.popupOpen]: '' } : null,
  disabled: (value: unknown): Record<string, string> | null =>
    value ? { 'data-disabled': '' } : null,
}

/**
 * Inner component that renders using useRender.
 */
const DropdownMenuTriggerInner = React.forwardRef<
  HTMLButtonElement,
  DropdownMenuTriggerProps & {
    triggerProps: React.ComponentPropsWithRef<'button'>
    triggerState: { open: boolean; disabled: boolean }
  }
>(function DropdownMenuTriggerInner(props, forwardedRef) {
  const {
    render,
    children,
    disabled: _disabled,
    className,
    style,
    triggerProps,
    triggerState,
    openOnHover: _openOnHover,
    delay: _delay,
    closeDelay: _closeDelay,
    ...rest
  } = props

  const state: DropdownMenuTrigger.State = React.useMemo(
    () => ({
      open: triggerState.open,
      disabled: triggerState.disabled,
    }),
    [triggerState.open, triggerState.disabled],
  )

  return useRender({
    // A press's reset, and the click guard, run when a `render` element's
    // handler skips ours too (`useTriggerPressClose`)
    render: recordRenderArrival(render, {
      onPointerDown: rest.onPointerDown,
      onClick: rest.onClick,
    }),
    ref: forwardedRef,
    state,
    stateAttributesMapping,
    props: {
      ...mergeElementProps<'button'>(triggerProps, {
        ...rest,
        className: resolveClassName(className, state),
        style: resolveStyle(style, state),
        children,
      } as Partial<React.ComponentPropsWithRef<'button'>>),
      [DropdownMenuTriggerDataAttributes.slot]: '',
    },
    defaultTagName: 'button',
  })
})

/**
 * A button that opens the dropdown menu.
 * Renders a `<button>` element.
 *
 * Supports `openOnHover` to open the menu when hovering the trigger,
 * with configurable `delay` and `closeDelay`.
 *
 * When `closeOnOutsidePress` is set to `'pointerdown'` on the Root,
 * the trigger will close the menu immediately on pointerdown when open.
 */
export const DropdownMenuTrigger = React.forwardRef<
  HTMLButtonElement,
  DropdownMenuTrigger.Props
>(function DropdownMenuTrigger(props, forwardedRef) {
  const {
    disabled,
    openOnHover,
    delay = 100,
    closeDelay,
    onPointerDown,
    onClick,
    ...rest
  } = props

  const tier = useMenuSurfaceTier()
  const { store } = tier
  // The root level's settings, rendered with the root: the trigger has the
  // root's `disabled` in the commit that changes it.
  const {
    closeAll,
    closeOnOutsidePress,
    disabled: rootDisabled,
  } = useMenuSurfaceSettings()
  const isOpen = store.useState('open')
  const isDisabled = disabled || rootDisabled

  const registerTrigger = useMenuElement('trigger')

  // Combine refs
  const setRef = React.useCallback(
    (element: HTMLButtonElement | null) => {
      registerTrigger(element)
      if (typeof forwardedRef === 'function') {
        forwardedRef(element)
      } else if (forwardedRef) {
        forwardedRef.current = element
      }
    },
    [forwardedRef, registerTrigger],
  )

  // A press on the trigger closes the open menu on pointerdown, after the
  // consumer's handler, and keeps the click it fires from its popup
  // layer's trigger's toggle, which would reopen it
  const pressClose = useTriggerPressClose({
    isOpen,
    closeAll,
    closeOnOutsidePress,
    onPointerDown,
    onClick,
  })

  // Its popup layer's trigger: Base UI's popover's, or ours
  const Trigger = useOverlayPart('Trigger')

  return (
    <Trigger
      ref={setRef}
      disabled={isDisabled}
      openOnHover={openOnHover}
      delay={delay}
      closeDelay={closeDelay}
      render={(triggerProps, triggerState) => (
        <DropdownMenuTriggerInner
          {...rest}
          onPointerDown={pressClose.onPointerDown}
          onClick={pressClose.onClick}
          disabled={isDisabled}
          triggerProps={triggerProps}
          triggerState={triggerState}
          ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
        />
      )}
    />
  )
})

export namespace DropdownMenuTrigger {
  export interface Props extends DropdownMenuTriggerProps {}
  export type State = DropdownMenuTriggerState
}
