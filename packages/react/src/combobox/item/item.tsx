'use client'

import * as React from 'react'
import { usePopupMenuItem } from '../../internal/popup-menu/index.js'
import {
  useFieldSelectionItem,
  useRegisterItemText,
} from '../../utils/field-selection.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../utils/types.js'
import { preventedBeforePart, usePart } from '../../utils/use-part.js'
import { useComboboxContext } from '../contexts/combobox-context.js'
import { ComboboxItemDataAttributes } from './item.data-attrs.js'
import {
  ComboboxItemContext,
  type ComboboxItemContextValue,
} from './item-context.js'

export { ComboboxItemDataAttributes }

export interface ComboboxItemState extends Record<string, unknown> {
  /**
   * Whether the item is highlighted (via keyboard or pointer).
   */
  highlighted: boolean
  /**
   * Whether the item is disabled.
   */
  disabled: boolean
  /**
   * Whether the item is currently selected.
   */
  selected: boolean
  first: boolean
  last: boolean
  firstInGroup: boolean
  lastInGroup: boolean
}

export interface ComboboxItemProps<Value = unknown>
  extends ComponentProps<'div', ComboboxItem.State> {
  /**
   * The value of this item. Required and must be unique within the Combobox.
   * Can be a primitive or an object.
   *
   * Pass `null` to render a clearable item: selecting it clears the selection
   * and its label is used as the input placeholder (Base UI parity).
   */
  value: Value | null

  /**
   * Text value to use for display in the input when this item is selected.
   * If not provided, the text content of the item will be used.
   * For object values, this can be auto-detected from `{ label }` shape.
   */
  textValue?: string

  /**
   * Additional keywords to match against when filtering.
   * Useful for aliases or synonyms.
   */
  keywords?: string[]

  /**
   * Whether this item is disabled.
   * Disabled items are not selectable and are skipped during keyboard navigation.
   */
  disabled?: boolean

  /**
   * Callback when this item is selected.
   */
  onSelect?: () => void

  /**
   * Whether to force render this item regardless of filter results.
   * @default false
   */
  forceMount?: boolean
}

const stateAttributesMapping = {
  highlighted: (value: unknown): Record<string, string> | null =>
    value ? { [ComboboxItemDataAttributes.highlighted]: '' } : null,
  disabled: (value: unknown): Record<string, string> | null =>
    value ? { [ComboboxItemDataAttributes.disabled]: '' } : null,
  selected: (value: unknown): Record<string, string> | null =>
    value ? { [ComboboxItemDataAttributes.selected]: '' } : null,
  first: (value: unknown) =>
    value ? { [ComboboxItemDataAttributes.first]: '' } : null,
  last: (value: unknown) =>
    value ? { [ComboboxItemDataAttributes.last]: '' } : null,
  firstInGroup: (value: unknown) =>
    value ? { [ComboboxItemDataAttributes.firstInGroup]: '' } : null,
  lastInGroup: (value: unknown) =>
    value ? { [ComboboxItemDataAttributes.lastInGroup]: '' } : null,
}

/**
 * A selectable item in the combobox dropdown.
 * Renders a `<div>` element with role="option".
 *
 * @template Value - The type of the item value (can be a primitive or object)
 */
function ComboboxItemImpl<Value = unknown>(
  props: ComboboxItemProps<Value>,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const {
    value,
    textValue: textValueProp,
    keywords: keywordsProp,
    disabled = false,
    onSelect,
    forceMount = false,
    render,
    className,
    style,
    children,
    'aria-describedby': ariaDescribedBy,
    ...rest
  } = props

  const comboboxContext = useComboboxContext<Value>()

  // Its value's text, keywords and selected state, and what picking it does
  // (`useFieldSelectionItem`, shared with the other field's items)
  const { serializedValue, listboxId, textValue, keywords, selected, select } =
    useFieldSelectionItem(comboboxContext, {
      value,
      textValue: textValueProp,
      keywords: keywordsProp,
      disabled,
      onSelect,
      clearIdPrefix: 'combobox-clear-',
    })

  // Determine close behavior based on context setting
  const closeOnClick = comboboxContext.closeOnSelect

  const item = usePopupMenuItem({
    id: listboxId,
    value: serializedValue,
    keywords,
    disabled,
    forceMount,
    closeOnClick,
    children,
    describedBy: ariaDescribedBy,
  })

  // Register the select handler that updates the value
  const { registerSelect } = item
  React.useEffect(() => registerSelect(select), [registerSelect, select])

  // Register item text for the input display
  useRegisterItemText(comboboxContext, serializedValue, textValue, children)

  const state: ComboboxItem.State = React.useMemo(
    () => ({
      highlighted: item.isHighlighted,
      disabled,
      selected,
      first: item.positional.first,
      last: item.positional.last,
      firstInGroup: item.positional.firstInGroup,
      lastInGroup: item.positional.lastInGroup,
    }),
    [item.isHighlighted, disabled, selected, item.positional],
  )

  const itemContextValue: ComboboxItemContextValue<Value> = React.useMemo(
    () => ({
      id: item.id,
      value,
      textValue,
      highlighted: item.isHighlighted,
      disabled,
      selected,
    }),
    [item.id, value, textValue, item.isHighlighted, disabled, selected],
  )

  // The item's own handlers. They run after the consumer's (`usePart`):
  // a consumer's `preventBaseUIHandler()` skips them, its `preventDefault()`
  // doesn't, and they skip an event a child already prevented
  // (`preventedBeforePart`).
  const handleClick = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!preventedBeforePart(event)) {
        item.handlers.onClick(event)
      }
    },
    [item.handlers],
  )

  const handlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!preventedBeforePart(event)) {
        item.handlers.onPointerMove(event)
      }
    },
    [item.handlers],
  )

  const element = usePart({
    render,
    ref: [item.ref, item.rowRef, forwardedRef],
    state,
    stateAttributesMapping,
    consumer: rest,
    props: {
      [ComboboxItemDataAttributes.slot]: '',
      id: item.id,
      role: 'option',
      'aria-describedby': item.describedBy,
      tabIndex: -1,
      'aria-selected': selected,
      'aria-disabled': disabled || undefined,
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
      onClick: handleClick,
      onPointerMove: handlePointerMove,
      onPointerDown: item.handlers.onPointerDown,
      children,
    },
    enabled: item.isVisible,
    defaultTagName: 'div',
  })

  if (!item.isVisible) {
    return null
  }

  return (
    <ComboboxItemContext.Provider
      value={itemContextValue as ComboboxItemContextValue}
    >
      {element}
    </ComboboxItemContext.Provider>
  )
}

export const ComboboxItem = /* @__PURE__ */ React.forwardRef(
  ComboboxItemImpl,
) as <Value = unknown>(
  props: ComboboxItemProps<Value> & React.RefAttributes<HTMLDivElement>,
) => React.ReactElement | null

export namespace ComboboxItem {
  export type State = ComboboxItemState
  export interface Props<Value = unknown> extends ComboboxItemProps<Value> {}
}
