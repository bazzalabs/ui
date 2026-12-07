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
import { useSelectContext } from '../contexts/select-context.js'
import { SelectItemDataAttributes } from './item.data-attrs.js'
import {
  SelectItemContext,
  type SelectItemContextValue,
} from './item-context.js'

export { SelectItemDataAttributes }

export interface SelectItemState extends Record<string, unknown> {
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

export interface SelectItemProps<Value = unknown>
  extends ComponentProps<'div', SelectItem.State> {
  /**
   * The value of this item. Required and must be unique within the Select.
   * Can be a primitive or an object.
   *
   * Pass `null` to render a clearable item: selecting it clears the selection
   * and its label is used as the trigger placeholder (Base UI parity).
   */
  value: Value | null

  /**
   * Text value to use for display in Select.Value when this item is selected.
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
    value ? { [SelectItemDataAttributes.highlighted]: '' } : null,
  disabled: (value: unknown): Record<string, string> | null =>
    value ? { [SelectItemDataAttributes.disabled]: '' } : null,
  selected: (value: unknown): Record<string, string> | null =>
    value ? { [SelectItemDataAttributes.selected]: '' } : null,
  first: (value: unknown) =>
    value ? { [SelectItemDataAttributes.first]: '' } : null,
  last: (value: unknown) =>
    value ? { [SelectItemDataAttributes.last]: '' } : null,
  firstInGroup: (value: unknown) =>
    value ? { [SelectItemDataAttributes.firstInGroup]: '' } : null,
  lastInGroup: (value: unknown) =>
    value ? { [SelectItemDataAttributes.lastInGroup]: '' } : null,
}

/**
 * A selectable item in the select dropdown.
 * Renders a `<div>` element with role="option".
 *
 * @template Value - The type of the item value (can be a primitive or object)
 */
function SelectItemImpl<Value = unknown>(
  props: SelectItemProps<Value>,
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

  const selectContext = useSelectContext<Value>()

  // Its value's text, keywords and selected state, and what picking it does
  // (`useFieldSelectionItem`, shared with the other field's items)
  const { serializedValue, listboxId, textValue, keywords, selected, select } =
    useFieldSelectionItem(selectContext, {
      value,
      textValue: textValueProp,
      keywords: keywordsProp,
      disabled,
      onSelect,
      clearIdPrefix: 'select-clear-',
    })

  // Determine close behavior: single-select closes, multi-select stays open
  const closeOnClick = !selectContext.multiple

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

  // Register item text for Select.Value display
  useRegisterItemText(selectContext, serializedValue, textValue, children)

  const state: SelectItem.State = React.useMemo(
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

  const itemContextValue: SelectItemContextValue<Value> = React.useMemo(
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
      [SelectItemDataAttributes.slot]: '',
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
    <SelectItemContext.Provider
      value={itemContextValue as SelectItemContextValue}
    >
      {element}
    </SelectItemContext.Provider>
  )
}

export const SelectItem = /* @__PURE__ */ React.forwardRef(SelectItemImpl) as <
  Value = unknown,
>(
  props: SelectItemProps<Value> & React.RefAttributes<HTMLDivElement>,
) => React.ReactElement | null

export namespace SelectItem {
  export type State = SelectItemState
  export interface Props<Value = unknown> extends SelectItemProps<Value> {}
}
