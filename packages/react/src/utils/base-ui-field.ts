'use client'

// ============================================================================
// Base UI Field adapter
// ============================================================================
// Select and Combobox inside a Base UI `Field` (UI-761): Base UI publishes the
// Field's parts but no hook for a control of another library, so this module
// reads the Field the way Base UI's own Select and Combobox do, through its
// `internals/*` entries. They're in Base UI's `exports` but undocumented, and
// can change in any release: every import of them is here, and nothing else in
// `src` imports them (see "Lint" in packages/react/AGENTS.md). Outside a Field
// they read Base UI's default contexts, whose setters do nothing, so a control
// outside one renders nothing more and keeps the consumer's props as they are.

// oxlint-disable-next-line no-restricted-imports -- the Field adapter (UI-761): registers the control with the Field and its Form
import { useRegisterFieldControl } from '@base-ui/react/internals/field-register-control'
// oxlint-disable-next-line no-restricted-imports -- the Field adapter (UI-761): the Field's state, setters and validation
import { useFieldRootContext } from '@base-ui/react/internals/field-root-context'
// oxlint-disable-next-line no-restricted-imports -- the Field adapter (UI-761): clears a Form's errors for the field
import { useFormContext } from '@base-ui/react/internals/form-context'
// oxlint-disable-next-line no-restricted-imports -- the Field adapter (UI-761): Base UI's dirty rule for a selected value
import { isSelectedValueDirty } from '@base-ui/react/internals/itemEquality'
// oxlint-disable-next-line no-restricted-imports -- the Field adapter (UI-761): Field.Label's and Field.Description's ids
import {
  useLabelableContext,
  useLabelableId,
} from '@base-ui/react/internals/labelable-provider'
// oxlint-disable-next-line no-restricted-imports -- the Field adapter (UI-761): the no-op Base UI's default Field context holds, to tell a Field from none
import { NOOP } from '@base-ui/react/internals/noop'
// oxlint-disable-next-line no-restricted-imports -- the Field adapter (UI-761): runs on a value change, as Base UI's controls do
import { useValueChanged } from '@base-ui/react/internals/useValueChanged'
import type * as React from 'react'
import { isValueEmpty } from './resolve-value-label.js'

export { isSelectedValueDirty, useRegisterFieldControl, useValueChanged }

export type FieldRoot = ReturnType<typeof useFieldRootContext>

/** What a control reads of an enclosing `Field.Root` and its label. */
export interface FieldBinding {
  /** Whether a `Field.Root` encloses the control. */
  inField: boolean
  field: FieldRoot
  /** The Field's control id (`Field.Label`'s `htmlFor`). */
  controlId: string | null | undefined
  /** `Field.Label`'s id. */
  labelId: string | undefined
  clearErrors: (name: string | undefined) => void
}

/**
 * The enclosing Base UI `Field.Root`, its label and its form, if any.
 *
 * A Field is there when its context isn't Base UI's default, whose
 * `setValidityData` is Base UI's `NOOP`: the check Base UI's own
 * `useFieldRootContext(false)` makes. `NOOP` comes through Base UI's own
 * `internals/noop`, so it's the object its default context holds even when
 * an app has another copy of `@base-ui/utils`.
 */
export function useFieldBinding(): FieldBinding {
  const field = useFieldRootContext()
  const { controlId, labelId } = useLabelableContext()
  const { clearErrors } = useFormContext()
  return {
    inField: field.setValidityData !== NOOP,
    field,
    controlId,
    labelId,
    clearErrors,
  }
}

/**
 * The control's id inside a `Field` (the one `Field.Label` points at,
 * registered with the Field): `id` when given, else the Field's. Outside a
 * Field it registers nothing and returns `undefined`, so the control keeps
 * the id it had.
 */
export function useFieldControlId(
  inField: boolean,
  id: string | undefined,
): string | undefined {
  const controlId = useLabelableId({ id, enabled: inField })
  return inField ? controlId : undefined
}

/**
 * The selection as the Field sees it, on every path (registration, change,
 * dirty, blur, dismissal): the values with `multiple`, else the value, with
 * an empty one (`''` after `Combobox.Clear`, or a `defaultValue` of `''`)
 * as `null`, as Base UI's own controls report it.
 */
export function fieldValue<Value>(
  multiple: boolean,
  value: Value | null | undefined,
  values: Value[],
): Value | Value[] | null {
  if (multiple) return values
  return isValueEmpty(value) ? null : (value as Value)
}

/**
 * The control lost focus, or its popup was dismissed with focus outside it:
 * the Field is touched and no longer focused, and validates the selection
 * (`fieldValue`) in `onBlur` mode. Does nothing outside a Field.
 */
export function blurField<Value>(
  field: FieldRoot,
  multiple: boolean,
  value: Value | null | undefined,
  values: Value[],
): void {
  field.setTouched(true)
  field.setFocused(false)
  if (field.validationMode === 'onBlur') {
    void field.validation.commit(fieldValue(multiple, value, values))
  }
}

/** The Field's state a control shows, as Base UI's own field controls do. */
export interface FieldControlState {
  /** Whether the field is valid; `null` until it's validated. */
  valid: boolean | null
  /** Whether the control has lost focus once. */
  touched: boolean
  /** Whether the value has changed from its initial value. */
  dirty: boolean
  /** Whether the control has a value. */
  filled: boolean
  /** Whether the control has focus. */
  focused: boolean
}

/** The Field's state for the control's own: the defaults outside a Field. */
export function fieldControlState(binding: FieldBinding): FieldControlState {
  const { valid, touched, dirty, filled, focused } = binding.field.state
  return { valid, touched, dirty, filled, focused }
}

/**
 * `valid` as Base UI's field controls show it: `data-valid` or
 * `data-invalid`, and neither until the field is validated. The other
 * field states are booleans, which `useRender` maps on its own
 * (`data-touched`, `data-dirty`, `data-filled`, `data-focused`).
 */
export const fieldValidityMapping = {
  valid: (value: unknown): Record<string, string> | null =>
    value == null
      ? null
      : value
        ? { 'data-valid': '' }
        : { 'data-invalid': '' },
}

/** A control's ARIA that its Field sets: what labels and describes it, and whether it's invalid. */
export interface FieldAria {
  'aria-labelledby'?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-invalid'?: React.AriaAttributes['aria-invalid']
}

/**
 * A control's ARIA inside a Field, from the consumer's (`aria`), as Base
 * UI's field controls get it (`validation.getValidationProps`):
 * `Field.Label` names it unless the consumer's `aria-labelledby` does,
 * `Field.Description` and `Field.Error` describe it after the consumer's
 * own descriptions, and an invalid Field (not disabled) marks it
 * `aria-invalid`, over the consumer's. Outside a Field, the consumer's as
 * they are.
 */
export function fieldAria(
  binding: FieldBinding,
  disabled: boolean,
  aria: FieldAria,
): FieldAria {
  if (!binding.inField) return aria
  return binding.field.validation.getValidationProps(disabled, {
    ...aria,
    'aria-labelledby': aria['aria-labelledby'] ?? binding.labelId,
  }) as FieldAria
}
