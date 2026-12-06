'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useStableCallback } from '@base-ui/utils/useStableCallback'
import { visuallyHidden } from '@base-ui/utils/visuallyHidden'
import * as React from 'react'
import {
  type FieldBinding,
  fieldValue,
  isSelectedValueDirty,
  useRegisterFieldControl,
  useValueChanged,
} from './base-ui-field.js'
import {
  type ItemEqualityComparer,
  itemIncludes,
  removeItem,
} from './item-equality.js'
import { type Items, mergeKeywords, resolveItemFromItems } from './items.js'
import {
  isValueEmpty,
  resolveLabel,
  stringifyAsValue,
} from './resolve-value-label.js'

// ============================================================================
// Field selection (design §6.6)
// ============================================================================
// The value a Select or a Combobox selects, shared by both: its value cell
// (single or multiple, controlled or not), the equality its rows are matched
// with, the text its items registered for their values, the inputs that
// submit and validate it with a form, and its side of an enclosing Base UI
// `Field` (`base-ui-field.ts`). The root owns it (`useFieldSelection`); each
// item reads it through its root's context (`useFieldSelectionItem`).

export interface UseFieldSelectionParams<Value> {
  multiple: boolean
  value: Value | null | undefined
  defaultValue: Value | null | undefined
  onValueChange: ((value: Value) => void) | undefined
  values: Value[] | undefined
  defaultValues: Value[] | undefined
  onValuesChange: ((values: Value[]) => void) | undefined
  isItemEqualToValue: ItemEqualityComparer<Value>
  itemToStringValue: ((itemValue: Value) => string) | undefined
  name: string | undefined
  form: string | undefined
  required: boolean | undefined
  /** Whether the field is disabled (its own `disabled` or the Field's). */
  disabled: boolean
  /** The enclosing Base UI `Field`, if any (`useFieldBinding`). */
  binding: FieldBinding
  /** The control the Field registers: the trigger, or the input. */
  controlRef: React.RefObject<HTMLElement | null>
}

export interface FieldSelection<Value> {
  /** The selected value (single selection), `null` for none. */
  value: Value | null
  /** The selected values (multiple selection). */
  values: Value[]
  /** Selects a value (single selection); `null` clears it. */
  onValueChange: (value: Value | null) => void
  /** Selects values (multiple selection). */
  onValuesChange: (values: Value[]) => void
  /** Each serialized item value's text, kept after its item unmounts. */
  itemTextRegistry: Map<string, string>
  /** Records an item's text for its serialized value. */
  registerItemText: (value: string, text: string) => () => void
  /**
   * The inputs that submit the selection with a form (`name` set) and
   * validate it (`required`, an enclosing `Field`).
   */
  hiddenInputs: React.ReactNode
}

/** The validation element's `onChange`: the value is the root's, set by its rows. */
const NO_CHANGE = () => {}

/**
 * Whether `itemValue` matches `value` (single selection) by the root's
 * equality, called as `isItemEqualToValue(itemValue, value)`. An empty side
 * (`null`, `undefined`, `''`) never reaches the comparer: it matches only
 * itself (`Object.is`).
 */
function matchesValue<Value>(
  itemValue: Value | null,
  value: Value | null,
  isItemEqualToValue: ItemEqualityComparer<Value>,
): boolean {
  if (isValueEmpty(itemValue) || isValueEmpty(value)) {
    return Object.is(itemValue, value)
  }
  return isItemEqualToValue(itemValue as Value, value as Value)
}

/**
 * Whether `itemValue` is the selected value (single selection). A `null`
 * item is selected while nothing is; an empty string is "no selection"
 * too, and never matches an item.
 */
function isSelectedValue<Value>(
  value: Value | null,
  itemValue: Value | null,
  isItemEqualToValue: ItemEqualityComparer<Value>,
): boolean {
  return value !== '' && matchesValue(itemValue, value, isItemEqualToValue)
}

/**
 * A Select's or a Combobox's selection, for its root. Picking the value
 * that's already selected (single selection: `isItemEqualToValue(next,
 * current)` holds, or a clearable `null` item while nothing is selected)
 * changes nothing and reports nothing. Multiple selection toggles as it
 * always has.
 */
export function useFieldSelection<Value>(
  params: UseFieldSelectionParams<Value>,
): FieldSelection<Value> {
  const {
    multiple,
    value: valueProp,
    defaultValue,
    onValueChange: onValueChangeProp,
    values: valuesProp,
    defaultValues,
    onValuesChange: onValuesChangeProp,
    isItemEqualToValue,
    itemToStringValue,
    name: nameProp,
    form,
    required,
    disabled,
    binding,
    controlRef,
  } = params
  const onValueChange = useStableCallback(onValueChangeProp)
  const onValuesChange = useStableCallback(onValuesChangeProp)
  const { inField, field, controlId, clearErrors } = binding
  // A Field's `name` wins, as for Base UI's own controls
  const name = field.name ?? nameProp

  // ===== Single Selection State =====
  const [internalValue, setInternalValue] = React.useState<Value | null>(
    defaultValue !== undefined ? defaultValue : null,
  )
  const value: Value | null =
    valueProp !== undefined ? valueProp : internalValue

  const handleValueChange = React.useCallback(
    (newValue: Value | null) => {
      // The value that's already selected, by the root's equality, or an
      // empty value again: nothing changes, so nothing's reported
      if (matchesValue(newValue, value, isItemEqualToValue)) return
      if (valueProp === undefined) {
        setInternalValue(newValue)
      }
      // `null` is only produced by a clearable item; the public onValueChange
      // type stays `(value: Value) => void` to keep `onValueChange={setState}`
      // ergonomic, so the null is forwarded through a cast at this boundary.
      onValueChange?.(newValue as Value)
    },
    [value, isItemEqualToValue, valueProp, onValueChange],
  )

  // ===== Multi Selection State =====
  const [internalValues, setInternalValues] = React.useState<Value[]>(
    defaultValues ?? [],
  )
  const values: Value[] = valuesProp !== undefined ? valuesProp : internalValues

  const handleValuesChange = React.useCallback(
    (newValues: Value[]) => {
      if (valuesProp === undefined) {
        setInternalValues(newValues)
      }
      onValuesChange?.(newValues)
    },
    [valuesProp, onValuesChange],
  )

  // ===== Item Text Registry =====
  // The registry persists item text even after items unmount (popup closes),
  // so the trigger or the input shows the selected value's label. Text is
  // only overwritten when items re-mount with new text, never deleted.
  const itemTextRegistryRef = React.useRef<Map<string, string>>(new Map())

  const registerItemText = React.useCallback(
    (itemValue: string, text: string) => {
      itemTextRegistryRef.current.set(itemValue, text)
      // No cleanup - text should persist even when items unmount
      return () => {}
    },
    [],
  )

  // ===== Field =====
  // Its side of an enclosing Base UI `Field`, as Base UI's own Select does:
  // the Field registers it with its value, knows whether it's filled, marks
  // it dirty and validates it as the value changes, all with the selection
  // as `fieldValue` maps it (an empty single value as `null`). Outside a
  // Field these reach Base UI's default context, whose setters do nothing.
  const formValue = fieldValue(multiple, value, values)
  const serializedValue =
    !multiple && value != null ? stringifyAsValue(value, itemToStringValue) : ''
  const hasValue = multiple ? values.length > 0 : serializedValue !== ''
  const getFormValue = useStableCallback(() =>
    multiple
      ? values.map((v) => stringifyAsValue(v, itemToStringValue))
      : serializedValue,
  )
  useRegisterFieldControl(
    controlRef,
    controlId ?? undefined,
    formValue,
    getFormValue,
    !disabled,
    nameProp,
  )
  useIsoLayoutEffect(() => {
    field.setFilled(hasValue)
  }, [field.setFilled, hasValue])
  useValueChanged(formValue, () => {
    clearErrors(name)
    field.setDirty(
      isSelectedValueDirty(
        formValue,
        field.validityData.initialValue,
        isItemEqualToValue as (itemValue: unknown, value: unknown) => boolean,
      ),
    )
    field.validation.change(formValue)
  })

  // ===== Inputs for Form Submission and Validation =====
  // Hidden inputs submit the value (one per value with `multiple`), as they
  // always have. Beside them, while it's `required` or in a Field, a
  // visually hidden `<textarea>` validates it: the browser never validates a
  // hidden input, and a text input would keep Enter in the form's own text
  // field from submitting it (implicit submission), which a textarea
  // doesn't. A press that focuses it (the browser showing its message)
  // focuses the control. Inside a Field, a disabled control isn't submitted,
  // as Base UI's own aren't (the Field leaves it out of `Form`'s values too);
  // outside one it still is.
  const focusControl = React.useCallback(
    () => controlRef.current?.focus(),
    [controlRef],
  )
  const { validation } = field
  // Base UI types its ref for an `<input>`; it reads only what a `<textarea>`
  // has too (`willValidate`, `validity`, `validationMessage`,
  // `setCustomValidity`)
  const validationRef = inField
    ? (validation.inputRef as React.Ref<unknown> as React.Ref<HTMLTextAreaElement>)
    : undefined
  const validates = Boolean(required) || inField
  const submitDisabled = inField && disabled ? true : undefined
  const hiddenInputs = React.useMemo(() => {
    const validationElement = validates ? (
      <textarea
        {...validation.getValidationProps(disabled, {
          onFocus: focusControl,
        })}
        ref={validationRef}
        value={serializedValue}
        onChange={NO_CHANGE}
        form={form}
        disabled={submitDisabled}
        required={Boolean(required) && !disabled && !hasValue}
        style={visuallyHidden}
        tabIndex={-1}
        aria-hidden
      />
    ) : null

    let submitted: React.ReactNode = null
    if (name && !multiple) {
      submitted = (
        <input
          type="hidden"
          name={name}
          value={serializedValue}
          form={form}
          disabled={submitDisabled}
          required={required}
        />
      )
    } else if (name && values.length > 0) {
      // Multiple hidden inputs for array submission
      submitted = values.map((v, index) => {
        const serialized = stringifyAsValue(v, itemToStringValue)
        return (
          <input
            key={serialized}
            type="hidden"
            name={name}
            value={serialized}
            form={form}
            disabled={submitDisabled}
            required={required && index === 0}
          />
        )
      })
    } else if (name) {
      // Empty hidden input to ensure field is submitted even when empty
      submitted = (
        <input
          type="hidden"
          name={name}
          value=""
          form={form}
          disabled={submitDisabled}
          required={required}
        />
      )
    }

    if (!validationElement) return submitted
    return (
      <>
        {submitted}
        {validationElement}
      </>
    )
  }, [
    validates,
    validation,
    focusControl,
    validationRef,
    form,
    required,
    disabled,
    submitDisabled,
    hasValue,
    multiple,
    name,
    serializedValue,
    values,
    itemToStringValue,
  ])

  return {
    value,
    values,
    onValueChange: handleValueChange,
    onValuesChange: handleValuesChange,
    itemTextRegistry: itemTextRegistryRef.current,
    registerItemText,
    hiddenInputs,
  }
}

/** What an item reads of its root's selection, from the root's context. */
export interface FieldSelectionContext<Value> {
  multiple: boolean
  value: Value | null
  values: Value[]
  onValueChange: (value: Value | null) => void
  onValuesChange: (values: Value[]) => void
  isItemEqualToValue: ItemEqualityComparer<Value>
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  items?: Items | undefined
  registerItemText: (value: string, text: string) => () => void
}

export interface UseFieldSelectionItemParams<Value> {
  /** The item's value; `null` for a clearable item. */
  value: Value | null
  textValue: string | undefined
  keywords: string[] | undefined
  disabled: boolean
  onSelect: (() => void) | undefined
  /** The prefix of a clearable item's own listbox id. */
  clearIdPrefix: string
}

export interface FieldSelectionItem {
  /** The item's value, serialized: its listbox value and registry key. */
  serializedValue: string
  /** A clearable (`null`) item's own listbox id, else `undefined`. */
  listboxId: string | undefined
  /** The text the item shows for its value, when it's known. */
  textValue: string | undefined
  /** The item's filter keywords: its own, its label and its `items` keywords. */
  keywords: string[] | undefined
  /** Whether the item's value is selected. */
  selected: boolean
  /** Selects the item's value: toggles it, sets it, or clears the selection. */
  select: () => void
}

/**
 * An item's side of its root's selection: its serialized value, its text
 * and keywords (from `items`, or an object value's label), whether it's
 * selected, and what picking it does. Register `select` with the item's row,
 * and its text with `useRegisterItemText`.
 */
export function useFieldSelectionItem<Value>(
  selection: FieldSelectionContext<Value>,
  params: UseFieldSelectionItemParams<Value>,
): FieldSelectionItem {
  const {
    value,
    textValue: textValueProp,
    keywords: keywordsProp,
    disabled,
    onSelect: onSelectProp,
    clearIdPrefix,
  } = params
  const onSelect = useStableCallback(onSelectProp)

  // Serialize value for registry key and internal lookups
  const serializedValue = React.useMemo(
    () => stringifyAsValue(value, selection.itemToStringValue),
    [value, selection.itemToStringValue],
  )

  // A null value serializes to '' which the listbox treats as "no id" and skips
  // registration. Give a clearable (null) item an explicit id so it still
  // registers and is selectable; its label still feeds filtering via keywords.
  const generatedItemId = React.useId()
  const listboxId =
    value === null ? `${clearIdPrefix}${generatedItemId}` : undefined

  // Resolve the item entry (label + keywords) from the items prop, for
  // auto-populating textValue and filter keywords.
  const itemFromItems = React.useMemo(
    () => resolveItemFromItems(selection.items, serializedValue),
    [selection.items, serializedValue],
  )
  const labelFromItems = itemFromItems?.label

  // Auto-resolve label from object value shape { label }
  const labelFromObjectValue = React.useMemo(
    () => resolveLabel(value, selection.itemToStringLabel),
    [value, selection.itemToStringLabel],
  )

  // The label the value resolves to: from items (if a string), else an
  // object value's label (when it isn't just its serialized value)
  const resolvedLabelText =
    typeof labelFromItems === 'string'
      ? labelFromItems
      : labelFromObjectValue && labelFromObjectValue !== serializedValue
        ? labelFromObjectValue
        : undefined

  // Auto-populate textValue: explicit prop > the resolved label > undefined
  const textValue = textValueProp ?? resolvedLabelText

  // Auto-add the label plus any items[].keywords to the filter keywords.
  const keywords = React.useMemo(
    () =>
      mergeKeywords(keywordsProp, [
        resolvedLabelText,
        ...(itemFromItems?.keywords ?? []),
      ]),
    [keywordsProp, resolvedLabelText, itemFromItems],
  )

  // Track if this item is selected using custom equality.
  const selected = selection.multiple
    ? itemIncludes(selection.values, value, selection.isItemEqualToValue)
    : isSelectedValue(selection.value, value, selection.isItemEqualToValue)

  const select = React.useCallback(() => {
    if (disabled) return

    if (selection.multiple) {
      // A null item clears all selections in multi-select mode.
      if (value == null) {
        selection.onValuesChange([])
      } else {
        // Toggle value in array using custom equality
        const newValues = selected
          ? removeItem(selection.values, value, selection.isItemEqualToValue)
          : [...selection.values, value]
        selection.onValuesChange(newValues)
      }
    } else {
      // Set single value (null clears the selection); the root skips the
      // value that's already selected
      selection.onValueChange(value)
    }

    onSelect?.()
  }, [disabled, selection, value, selected, onSelect])

  return { serializedValue, listboxId, textValue, keywords, selected, select }
}

/**
 * Records an item's text for its serialized value in its root's registry,
 * so the trigger or the input shows the selected value's label after the
 * item unmounts: `textValue`, else its children when they're a string.
 */
export function useRegisterItemText(
  selection: Pick<FieldSelectionContext<unknown>, 'registerItemText'>,
  serializedValue: string,
  textValue: string | undefined,
  children: React.ReactNode,
) {
  const textRef = React.useRef<string | undefined>(textValue)

  const { registerItemText } = selection

  React.useEffect(() => {
    // Use textValue if provided, otherwise extract from children
    const text = textValue ?? textRef.current
    if (text) {
      return registerItemText(serializedValue, text)
    }
  }, [serializedValue, textValue, registerItemText])

  // Update text ref when children might have changed (for extraction)
  React.useEffect(() => {
    if (!textValue && typeof children === 'string') {
      textRef.current = children
      registerItemText(serializedValue, children)
    }
  }, [children, textValue, serializedValue, registerItemText])
}
