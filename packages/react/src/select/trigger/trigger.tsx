'use client'

import * as React from 'react'
import {
  OverlayTrigger,
  useMenuElement,
  useMenuSurfaceSettings,
  useMenuSurfaceTier,
  useTriggerPressClose,
} from '../../internal/popup-menu/members.js'
import {
  blurField,
  type FieldBinding,
  fieldAria,
  fieldControlState,
  fieldValidityMapping,
  useFieldBinding,
  useFieldControlId,
} from '../../utils/base-ui-field.js'
import { useRender } from '../../utils/base-ui-render.js'
import { mergeElementProps } from '../../utils/merge-element-props.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../utils/resolve-state-props.js'
import { isValueEmpty } from '../../utils/resolve-value-label.js'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../utils/types.js'
import {
  recordRenderArrival,
  useComposedHandler,
} from '../../utils/use-part.js'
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
  /**
   * Whether the enclosing `Field` is valid; `null` until it's validated or
   * outside a `Field`.
   */
  valid: boolean | null
  /**
   * Whether the trigger has lost focus once, inside a `Field`.
   */
  touched: boolean
  /**
   * Whether the value has changed from its initial value, inside a `Field`.
   */
  dirty: boolean
  /**
   * Whether a value is selected, inside a `Field`.
   */
  filled: boolean
  /**
   * Whether the trigger has focus, inside a `Field`.
   */
  focused: boolean
}

export interface SelectTriggerProps
  extends WithPreventableBaseHandlers<
    ComponentProps<'button', SelectTrigger.State>
  > {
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
  ...fieldValidityMapping,
}

/**
 * Inner component that renders using useRender.
 * This allows us to use hooks while being called from its popup layer's
 * trigger's render prop.
 */
const SelectTriggerInner = /* @__PURE__ */ React.forwardRef<
  HTMLButtonElement,
  SelectTriggerProps & {
    triggerProps: React.ComponentPropsWithRef<'button'>
    triggerState: { open: boolean }
    fieldBinding: FieldBinding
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
    fieldBinding,
    ...rest
  } = props

  const selectContext = useSelectContext()
  const { store } = useMenuSurfaceTier()
  const disabled = disabledProp ?? selectContext.disabled

  // Determine if showing placeholder
  // Match Base UI: null, undefined, or empty string = no selection
  const hasValue = selectContext.multiple
    ? selectContext.values.length > 0
    : !isValueEmpty(selectContext.value)

  // An enclosing Base UI `Field`'s state, as its own controls show it
  const { valid, touched, dirty, filled, focused } =
    fieldControlState(fieldBinding)
  const state: SelectTrigger.State = React.useMemo(
    () => ({
      open: triggerState.open,
      disabled,
      placeholder: !hasValue,
      valid,
      touched,
      dirty,
      filled,
      focused,
    }),
    [
      triggerState.open,
      disabled,
      hasValue,
      valid,
      touched,
      dirty,
      filled,
      focused,
    ],
  )

  // Inside a Field, the trigger's focus is the Field's: a blur that isn't
  // into the popup (the select open) touches it, and validates it in
  // `onBlur` mode. After the consumer's handlers.
  const { inField, field } = fieldBinding
  const handleOwnFocus = React.useCallback(
    () => field.setFocused(true),
    [field],
  )
  const handleOwnBlur = React.useCallback(() => {
    if (store.select('open')) return
    blurField(
      field,
      selectContext.multiple,
      selectContext.value,
      selectContext.values,
    )
  }, [field, store, selectContext])
  const handleFocus = useComposedHandler(rest.onFocus, handleOwnFocus)
  const handleBlur = useComposedHandler(rest.onBlur, handleOwnBlur)
  const aria = fieldAria(fieldBinding, disabled, {
    'aria-labelledby': rest['aria-labelledby'],
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
  })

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
        // The root's `required` over the consumer's own
        'aria-required': selectContext.required ? true : rest['aria-required'],
        'aria-labelledby': aria['aria-labelledby'],
        'aria-describedby': aria['aria-describedby'],
        'aria-invalid': aria['aria-invalid'],
        onFocus: inField ? handleFocus : rest.onFocus,
        onBlur: inField ? handleBlur : rest.onBlur,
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
export const SelectTrigger = /* @__PURE__ */ React.forwardRef<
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
    id,
    ...rest
  } = props
  const selectContext = useSelectContext()
  const tier = useMenuSurfaceTier()
  // Inside a Base UI `Field`, the trigger is its control: `Field.Label`
  // points at its id
  const fieldBinding = useFieldBinding()
  const controlId = useFieldControlId(fieldBinding.inField, id)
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
  // consumer's handler, and keeps the click it fires from its popup layer's
  // trigger's toggle, which would reopen it
  const pressClose = useTriggerPressClose({
    isOpen,
    closeAll,
    closeOnOutsidePress,
    onPointerDown,
    onClick,
  })

  return (
    <OverlayTrigger
      ref={setRef}
      disabled={disabled}
      openOnHover={openOnHover}
      delay={delay}
      closeDelay={closeDelay}
      // Its id, on its element too: inside a Field, the Field's control id
      // (`Field.Label` points at it); its own, else generated
      id={controlId ?? id}
      // In Tab's order unless disabled, inside a Base UI composite too, as
      // Base UI's `Select.Trigger` sets it itself (UI-810)
      tabIndex={disabled ? -1 : 0}
      render={(triggerProps, triggerState) => (
        <SelectTriggerInner
          {...rest}
          fieldBinding={fieldBinding}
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
