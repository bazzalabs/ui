'use client'

import * as React from 'react'
import { useFocusOwner } from '../../internal/popup-menu/index.js'
import {
  useMenuElement,
  useMenuSurfaceSettings,
  useMenuSurfaceTier,
  useOverlayAnchor,
} from '../../internal/popup-menu/members.js'
import {
  blurField,
  fieldAria,
  fieldControlState,
  fieldValidityMapping,
  useFieldBinding,
  useFieldControlId,
} from '../../utils/base-ui-field.js'
import { useRender } from '../../utils/base-ui-render.js'
import { resolveLabelFromItems } from '../../utils/items.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../utils/types.js'
import {
  recordRenderArrival,
  thenAlways,
  useComposedHandler,
} from '../../utils/use-part.js'
import { useComboboxContext } from '../contexts/combobox-context.js'
import { useIsInsideInputWrapper } from '../input-wrapper/input-wrapper-context.js'
import { ComboboxInputDataAttributes } from './input.data-attrs.js'
import { useComboboxDisplayValue } from './use-combobox-display-value.js'
import { useComboboxInputBehavior } from './use-combobox-input-behavior.js'

export { ComboboxInputDataAttributes }

export interface ComboboxInputState extends Record<string, unknown> {
  /**
   * Whether the combobox popup is open.
   */
  open: boolean
  /**
   * Whether the input is disabled.
   */
  disabled: boolean
  /**
   * Whether the input currently shows placeholder (no value selected).
   */
  placeholder: boolean
  /**
   * Whether the enclosing `Field` is valid; `null` until it's validated or
   * outside a `Field`.
   */
  valid: boolean | null
  /**
   * Whether the input has lost focus once, inside a `Field`.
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
   * Whether the input has focus, inside a `Field`.
   */
  focused: boolean
}

/**
 * Cursor behavior when the combobox popup opens.
 * - `'none'` - Don't move the cursor (cursor appears where clicked)
 * - `'end'` - Move cursor to the end of the input
 * - `'select-all'` - Move cursor to the end and select all text
 */
export type ComboboxInputCursorBehavior = 'none' | 'end' | 'select-all'

export interface ComboboxInputProps
  extends Omit<
    ComponentProps<'input', ComboboxInput.State>,
    'value' | 'onChange' | 'type'
  > {
  /**
   * Placeholder text shown when no value is selected and input is empty.
   * Overrides the placeholder set on Combobox.Root.
   */
  placeholder?: string

  /**
   * Cursor behavior when the combobox popup opens.
   * - `'none'` - Don't move the cursor (cursor appears where clicked)
   * - `'end'` - Move cursor to the end of the input
   * - `'select-all'` - Move cursor to the end and select all text
   *
   * @default 'none'
   */
  cursorBehavior?: ComboboxInputCursorBehavior
}

/**
 * An input that acts as both the trigger and search field for the combobox.
 * Renders an `<input>` element with combobox ARIA semantics.
 */
export const ComboboxInput = /* @__PURE__ */ React.forwardRef<
  HTMLInputElement,
  ComboboxInput.Props
>(function ComboboxInput(props, forwardedRef) {
  const {
    placeholder: placeholderProp,
    disabled: disabledProp,
    cursorBehavior = 'none',
    render,
    className,
    style,
    onFocus,
    onBlur,
    onClick,
    onKeyDown,
    ...rest
  } = props

  const comboboxContext = useComboboxContext()
  const tier = useMenuSurfaceTier()
  const fieldBinding = useFieldBinding()
  const controlId = useFieldControlId(fieldBinding.inField, rest.id)
  const focusOwnerStore = useFocusOwner()
  const isInsideInputWrapper = useIsInsideInputWrapper()

  const menuDisabled = useMenuSurfaceSettings().disabled
  const disabled = (disabledProp ?? comboboxContext.disabled) || menuDisabled

  // A `null` item's label (looked up under the empty-string key) acts as the
  // placeholder, taking precedence over the Root placeholder but not an
  // explicit `placeholder` prop on the input.
  const nullItemLabel = resolveLabelFromItems(comboboxContext.items, '')
  const placeholder =
    placeholderProp ??
    (typeof nullItemLabel === 'string' ? nullItemLabel : undefined) ??
    comboboxContext.placeholder

  // Get open state
  const open = tier.store.useState('open')

  // Use display value hook
  const { hasValue, displayValue, getValueText } = useComboboxDisplayValue({
    comboboxContext,
    open,
  })

  // Use input behavior hook
  const { handleChange, handleFocus, handleBlur, handleClick, handleKeyDown } =
    useComboboxInputBehavior({
      comboboxContext,
      store: tier.store,
      focusOwnerStore,
      open,
      disabled,
      cursorBehavior,
      hasValue,
      getValueText,
      onFocus,
      onBlur,
      onClick,
      onKeyDown,
    })

  // Build data attributes
  const dataAttrs: Record<string, string> = {
    [ComboboxInputDataAttributes.slot]: '',
  }
  if (open) {
    dataAttrs[ComboboxInputDataAttributes.open] = ''
  } else {
    dataAttrs[ComboboxInputDataAttributes.closed] = ''
  }
  if (disabled) {
    dataAttrs[ComboboxInputDataAttributes.disabled] = ''
  }
  if (!hasValue) {
    dataAttrs[ComboboxInputDataAttributes.placeholder] = ''
  }
  // Add input-embedded data attribute when layout is input-embedded
  if (comboboxContext.layout === 'input-embedded') {
    dataAttrs['data-input-embedded'] = ''
  }

  // Register input element for positioning
  const mergedRef = React.useCallback(
    (node: HTMLInputElement | null) => {
      comboboxContext.setInputElement(node)
      if (typeof forwardedRef === 'function') {
        forwardedRef(node)
      } else if (forwardedRef) {
        forwardedRef.current = node
      }
    },
    [forwardedRef, comboboxContext],
  )

  // An enclosing Base UI `Field`'s state, as its own controls show it
  const { valid, touched, dirty, filled, focused } =
    fieldControlState(fieldBinding)
  const state: ComboboxInput.State = React.useMemo(
    () => ({
      open,
      disabled,
      placeholder: !hasValue,
      valid,
      touched,
      dirty,
      filled,
      focused,
    }),
    [open, disabled, hasValue, valid, touched, dirty, filled, focused],
  )

  // Inside a Field, the input is its control: `Field.Label` points at its
  // id, and its focus is the Field's (a blur touches it, and validates it in
  // `onBlur` mode), after the consumer's and the input's own handlers.
  const { inField, field } = fieldBinding
  const handleFieldFocus = React.useCallback(
    () => field.setFocused(true),
    [field],
  )
  const handleFieldBlur = React.useCallback(
    () =>
      blurField(
        field,
        comboboxContext.multiple,
        comboboxContext.value,
        comboboxContext.values,
      ),
    [field, comboboxContext],
  )
  const handleFocusInField = useComposedHandler(handleFocus, handleFieldFocus)
  const handleBlurInField = useComposedHandler(handleBlur, handleFieldBlur)
  const aria = fieldAria(fieldBinding, disabled, {
    'aria-labelledby': rest['aria-labelledby'],
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
  })

  // When input-embedded layout, apply styles to position input above the popup
  // Skip z-index if inside an InputWrapper (the wrapper handles z-index)
  const inputEmbeddedStyles: React.CSSProperties | undefined =
    comboboxContext.layout === 'input-embedded' && !isInsideInputWrapper
      ? { position: 'relative', zIndex: 1 }
      : undefined

  // The input opens and anchors the popup: a press on it isn't an outside press
  const triggerRef = useMenuElement('trigger')
  // Its popup layer's anchor: it keeps focus while the popup is open, and
  // its keys reach the layer, after the consumer's and its own handlers
  // (the layer's Escape closes the topmost popup alone, and stops), as an
  // anchor's (`useOverlayAnchor`)
  const anchor = useOverlayAnchor()
  const handleKeyDownThenLayer = React.useMemo(
    () => thenAlways(handleKeyDown, anchor.onKeyDown),
    [handleKeyDown, anchor.onKeyDown],
  )

  const element = useRender({
    render: recordRenderArrival(render, { onKeyDown: handleKeyDown }),
    ref: [mergedRef, triggerRef, anchor.ref],
    state,
    stateAttributesMapping: fieldValidityMapping,
    props: {
      ...rest,
      ...dataAttrs,
      type: 'text',
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': open,
      'aria-controls': comboboxContext.listId,
      'aria-haspopup': 'listbox',
      autoComplete: 'off',
      autoCorrect: 'off',
      spellCheck: false,
      disabled,
      placeholder: !hasValue ? placeholder : undefined,
      className: resolveClassName(className, state),
      style: { ...inputEmbeddedStyles, ...resolveStyle(style, state) },
      value: displayValue,
      onChange: handleChange,
      id: controlId ?? rest.id,
      // The root's `required` over the consumer's own
      'aria-required': comboboxContext.required ? true : rest['aria-required'],
      'aria-labelledby': aria['aria-labelledby'],
      'aria-describedby': aria['aria-describedby'],
      'aria-invalid': aria['aria-invalid'],
      onFocus: inField ? handleFocusInField : handleFocus,
      onBlur: inField ? handleBlurInField : handleBlur,
      onClick: handleClick,
      onKeyDown: handleKeyDownThenLayer,
    },
    defaultTagName: 'input',
  })

  return element
})

export namespace ComboboxInput {
  export interface Props extends ComboboxInputProps {}
  export type State = ComboboxInputState
}
