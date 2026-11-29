/**
 * Data attributes for ComboboxInput component.
 */
export const ComboboxInputDataAttributes = {
  /**
   * Identifies the component part.
   * @type {'bazzaui-combobox-input'}
   */
  slot: 'bazzaui-combobox-input',
  /** Present when the combobox popup is open. */
  open: 'data-open',
  /** Present when the combobox popup is closed. */
  closed: 'data-closed',
  /** Present when the input is disabled. */
  disabled: 'data-disabled',
  /** Present when no value is selected (showing placeholder). */
  placeholder: 'data-placeholder',
  /** Present when the enclosing `Field` is valid. */
  valid: 'data-valid',
  /** Present when the enclosing `Field` is invalid. */
  invalid: 'data-invalid',
  /** Present when the input has lost focus once, inside a `Field`. */
  touched: 'data-touched',
  /** Present when the value has changed from its initial value, inside a `Field`. */
  dirty: 'data-dirty',
  /** Present when a value is selected, inside a `Field`. */
  filled: 'data-filled',
  /** Present when the input has focus, inside a `Field`. */
  focused: 'data-focused',
} as const
