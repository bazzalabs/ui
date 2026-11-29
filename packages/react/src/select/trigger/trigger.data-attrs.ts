export const SelectTriggerDataAttributes = {
  /**
   * Identifies the component part.
   * @type {'bazzaui-select-trigger'}
   */
  slot: 'bazzaui-select-trigger',
  /**
   * Present when the select dropdown is open.
   */
  open: 'data-open',
  /**
   * Present when the select dropdown is closed.
   */
  closed: 'data-closed',
  /**
   * Present when the trigger is disabled.
   */
  disabled: 'data-disabled',
  /**
   * Present when no value is selected (showing placeholder).
   */
  placeholder: 'data-placeholder',
  /**
   * Present when the enclosing `Field` is valid.
   */
  valid: 'data-valid',
  /**
   * Present when the enclosing `Field` is invalid.
   */
  invalid: 'data-invalid',
  /**
   * Present when the trigger has lost focus once, inside a `Field`.
   */
  touched: 'data-touched',
  /**
   * Present when the value has changed from its initial value, inside a `Field`.
   */
  dirty: 'data-dirty',
  /**
   * Present when a value is selected, inside a `Field`.
   */
  filled: 'data-filled',
  /**
   * Present when the trigger has focus, inside a `Field`.
   */
  focused: 'data-focused',
} as const
