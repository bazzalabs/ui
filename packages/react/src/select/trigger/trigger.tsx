'use client'

import { Popover } from '@base-ui/react/popover'
import { useRender } from '@base-ui/react/use-render'
import * as React from 'react'
import {
  useMenuElement,
  useMenuSurfaceSettings,
  useMenuSurfaceTier,
  useTriggerPressClose,
} from '../../internal/popup-menu/members.js'
import { mergeElementProps } from '../../utils/merge-element-props.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../utils/resolve-state-props.js'
import { isValueEmpty } from '../../utils/resolve-value-label.js'
import type { ComponentProps } from '../../utils/types.js'
import { recordRenderArrival } from '../../utils/use-part.js'
import { useSelectContext } from '../contexts/select-context.js'
import { SelectTriggerDataAttributes } from './trigger.data-attrs.js'

export { SelectTriggerDataAttributes }

export interface SelectTriggerState extends Record<string, unknown> {
  /**
   * Whether the select is open.
   */
  open: boolean
  /**
   * Whether the select is disabled.
   */
  disabled: boolean
  /**
   * Whether the select currently shows placeholder (no value selected).
   */
  placeholder: boolean
}

export interface SelectTriggerProps
  extends ComponentProps<'button', SelectTrigger.State> {
  /**
   * Whether the trigger is disabled.
   */
  disabled?: boolean
  /**
   * Whether the select opens when hovering the trigger.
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
    value ? { [SelectTriggerDataAttributes.open]: '' } : null,
  disabled: (value: unknown): Record<string, string> | null =>
    value ? { [SelectTriggerDataAttributes.disabled]: '' } : null,
  placeholder: (value: unknown): Record<string, string> | null =>
    value ? { [SelectTriggerDataAttributes.placeholder]: '' } : null,
}

/**
 * Inner component that renders using useRender.
 * This allows us to use hooks while being called from Popover.Trigger's render prop.
 */
const SelectTriggerInner = React.forwardRef<
  HTMLButtonElement,
  SelectTriggerProps & {
    triggerProps: React.ComponentPropsWithRef<'button'>
    triggerState: { open: boolean }
  }
>(function SelectTriggerInner(props, forwardedRef) {
  const {
    render,
    children,
    disabled: disabledProp,
    className,
    style,
    triggerProps,
    triggerState,
    ...rest
  } = props

  const selectContext = useSelectContext()
  const disabled = disabledProp ?? selectContext.disabled

  // Determine if showing placeholder
  // Match Base UI: null, undefined, or empty string = no selection
  const hasValue = selectContext.multiple
    ? selectContext.values.length > 0
    : !isValueEmpty(selectContext.value)

  const state: SelectTrigger.State = React.useMemo(
    () => ({
      open: triggerState.open,
      disabled,
      placeholder: !hasValue,
    }),
    [triggerState.open, disabled, hasValue],
  )

  // Register trigger element for positioning
  const internalRef = React.useCallback(
    (node: HTMLButtonElement | null) => {
      selectContext.setTriggerElement(node)
    },
    [selectContext],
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
      [SelectTriggerDataAttributes.slot]: '',
      ref: internalRef,
      role: 'combobox' as const,
      'aria-haspopup': 'listbox' as const,
      'aria-controls': selectContext.listId,
    },
    defaultTagName: 'button',
  })
})

/**
 * A button that opens the select dropdown.
 * Renders a `<button>` element with combobox ARIA semantics.
 *
 * Supports `openOnHover` to open the select when hovering the trigger,
 * with configurable `delay` and `closeDelay`.
 */
export const SelectTrigger = React.forwardRef<
  HTMLButtonElement,
  SelectTrigger.Props
>(function SelectTrigger(props, forwardedRef) {
  const {
    disabled: disabledProp,
    openOnHover,
    delay = 100,
    closeDelay,
    onPointerDown,
    onClick,
    ...rest
  } = props
  const selectContext = useSelectContext()
  const tier = useMenuSurfaceTier()
  const { store } = tier
  const settings = useMenuSurfaceSettings()
  const { closeAll, closeOnOutsidePress } = settings
  const disabled = (disabledProp ?? selectContext.disabled) || settings.disabled
  const isOpen = store.useState('open')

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

  // A press on the trigger closes the open select on pointerdown, after the
  // consumer's handler, and keeps the click it fires from Popover.Trigger's
  // toggle, which would reopen it
  const pressClose = useTriggerPressClose({
    isOpen,
    closeAll,
    closeOnOutsidePress,
    onPointerDown,
    onClick,
  })

  return (
    <Popover.Trigger
      ref={setRef}
      disabled={disabled}
      openOnHover={openOnHover}
      delay={delay}
      closeDelay={closeDelay}
      render={(triggerProps, triggerState) => (
        <SelectTriggerInner
          {...rest}
          onPointerDown={pressClose.onPointerDown}
          onClick={pressClose.onClick}
          disabled={disabled}
          triggerProps={triggerProps}
          triggerState={triggerState}
          ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
        />
      )}
    />
  )
})

export namespace SelectTrigger {
  export interface Props extends SelectTriggerProps {}
  export type State = SelectTriggerState
}
