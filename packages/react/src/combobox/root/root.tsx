'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useStableCallback } from '@base-ui/utils/useStableCallback'
import * as React from 'react'
import type { VirtualItem } from '../../internal/listbox/index.js'
import type {
  PopupMenuDebugOptions,
  PopupMenuHighlightChangeHandler,
  PopupMenuRootActions,
} from '../../internal/popup-menu/index.js'
import {
  askRootOpen,
  LAYER_HOVERLESS_POPOVER,
  MenuRootLayer,
  mirrorToBaseUI,
  type PopupMenuOpenChangeReason,
  useMenuRoot,
  useMenuRootActions,
} from '../../internal/popup-menu/members.js'
import { useFieldBinding } from '../../utils/base-ui-field.js'
import { REASONS } from '../../utils/events/index.js'
import { useFieldSelection } from '../../utils/field-selection.js'
import {
  defaultItemEquality,
  type ItemEqualityComparer,
} from '../../utils/item-equality.js'
import type { Items } from '../../utils/items.js'
import {
  ComboboxContext,
  type ComboboxContextValue,
  type ComboboxFilterMode,
} from '../contexts/combobox-context.js'
import type { ComboboxLayout } from '../contexts/combobox-positioner-context.js'
import type {
  ComboboxHighlightChangeEventDetails,
  ComboboxOpenChangeEventDetails,
} from '../events.js'

/**
 * Helper type to determine the value type based on the multiple flag.
 */
type ComboboxValueType<
  Value,
  Multiple extends boolean | undefined,
> = Multiple extends true ? Value[] : Value | null

export interface ComboboxRootProps<
  Value = unknown,
  Multiple extends boolean | undefined = false,
> {
  // ===== Open State =====
  /**
   * Whether the combobox is open.
   * Use for controlled mode.
   */
  open?: boolean

  /**
   * Callback when the open state changes.
   * The second parameter contains event details including the reason for the change.
   */
  onOpenChange?: (
    open: boolean,
    eventDetails: ComboboxOpenChangeEventDetails,
  ) => void

  /**
   * Whether the combobox is initially open.
   * Use for uncontrolled mode.
   * @default false
   */
  defaultOpen?: boolean

  /**
   * A ref to imperative actions.
   * - `close`: closes the menu imperatively.
   * - `unmount`: unmounts the popup imperatively (when keep-mounted mode is enabled).
   * - `setDisabled`: enables/disables the menu imperatively.
   */
  actionsRef?: React.RefObject<ComboboxRoot.Actions | null>

  // ===== Single Selection =====
  /**
   * Current selected value (single-select mode).
   * Use for controlled mode.
   * Can be a primitive or an object.
   */
  value?: ComboboxValueType<Value, Multiple>

  /**
   * Default selected value (single-select mode).
   * Use for uncontrolled mode.
   */
  defaultValue?: ComboboxValueType<Value, Multiple>

  /**
   * Callback when the selected value changes (single-select mode).
   *
   * Note: when a clearable (`null`) item is selected, this is called with
   * `null` at runtime. If you use `null` items, handle that case.
   */
  onValueChange?: (value: Value) => void

  // ===== Multi Selection =====
  /**
   * Whether multi-select mode is enabled.
   * @default false
   */
  multiple?: Multiple

  /**
   * Current selected values (multi-select mode).
   * Use for controlled mode.
   */
  values?: Value[]

  /**
   * Default selected values (multi-select mode).
   * Use for uncontrolled mode.
   */
  defaultValues?: Value[]

  /**
   * Callback when the selected values change (multi-select mode).
   */
  onValuesChange?: (values: Value[]) => void

  // ===== Object Value Support =====
  /**
   * Custom comparison logic used to determine if a combobox item value
   * matches the current selected value.
   * Useful when item values are objects without matching referentially.
   * Defaults to Object.is comparison.
   * Rows call it as they render: define it outside the component, or memoize
   * it, as a new function renders every row again.
   */
  isItemEqualToValue?: ItemEqualityComparer<Value>

  /**
   * When the item values are objects (`<Combobox.Item value={object}>`),
   * this function converts the object value to a string representation
   * for display in the input.
   * If the shape of the object is `{ value, label }`, the label will be
   * used automatically without needing to specify this prop.
   * Rows call it as they render: define it outside the component, or memoize
   * it, as a new function renders every row again.
   */
  itemToStringLabel?: (itemValue: Value) => string

  /**
   * When the item values are objects (`<Combobox.Item value={object}>`),
   * this function converts the object value to a string representation
   * for form submission.
   * If the shape of the object is `{ value, label }`, the value will be
   * used automatically without needing to specify this prop.
   * Rows call it as they render: define it outside the component, or memoize
   * it, as a new function renders every row again.
   */
  itemToStringValue?: (itemValue: Value) => string

  // ===== Input State =====
  /**
   * Current input value.
   * Use for controlled mode.
   */
  inputValue?: string

  /**
   * Default input value.
   * Use for uncontrolled mode.
   */
  defaultInputValue?: string

  /**
   * Callback when the input value changes.
   */
  onInputValueChange?: (value: string) => void

  // ===== Form Integration =====
  /**
   * Form field name for submission.
   * When set, hidden input(s) will be rendered for form submission.
   */
  name?: string

  /**
   * Associate with a form by ID.
   */
  form?: string

  /**
   * Whether this field is required.
   */
  required?: boolean

  /**
   * Whether the combobox is disabled.
   * @default false
   */
  disabled?: boolean

  /**
   * Placeholder text for the input.
   * @default "Search..."
   */
  placeholder?: string

  /**
   * Data structure of the items rendered in the combobox popup.
   * When specified, the input shows the label of the selected item
   * instead of the raw value.
   *
   * Can be a record mapping values to labels, or an array of
   * `{ value, label, keywords? }` objects. Only the array form can express
   * `keywords` (extra filter terms) or a `null` (clearable) value.
   * Keep the same array between renders (define it outside the component, or
   * memoize it): each array's lookup is built once.
   * @example
   * ```tsx
   * // Record format
   * <Combobox.Root items={{ us: 'United States', uk: 'United Kingdom' }}>
   *
   * // Array format (supports keywords and a null clearable item)
   * <Combobox.Root items={[
   *   { value: null, label: 'Select a country' },
   *   { value: 'us', label: 'United States', keywords: ['america', 'usa'] },
   *   { value: 'uk', label: 'United Kingdom' },
   * ]}>
   * ```
   */
  items?: Items

  // ===== Behavior =====
  /**
   * Determines if the combobox enters a modal state when open.
   *
   * - `true`: user interaction is limited to the combobox: document page scroll
   *   is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the combobox, but document page
   *   scroll is not locked and pointer interactions outside of it remain enabled.
   *
   * @default false
   */
  modal?: boolean | 'trap-focus'

  /**
   * Whether to close the popup after selecting an item.
   * @default true for single-select, false for multi-select
   */
  closeOnSelect?: boolean

  /**
   * Whether to open the popup when the input is focused.
   * @default true
   */
  openOnFocus?: boolean

  /**
   * Elements outside the menu that don't dismiss it: pressing one, or moving focus from the menu to one, is no outside press or focus-out. Read when the event happens, so the elements may change over time.
   * On a modal menu, the backdrop takes presses on the elements under it, so the prop only reaches elements stacked above the backdrop.
   */
  getDismissExemptElements?: () => ReadonlyArray<Element | null | undefined>

  // ===== Virtualization =====
  /**
   * Whether virtualization mode is enabled.
   * When true, items should provide an explicit `index` prop and
   * the `virtualItems` prop should be provided for navigation to work correctly.
   * @default false
   */
  virtualized?: boolean

  /**
   * Pre-registered items for virtualization.
   * When provided with `virtualized={true}`, this allows navigation to work
   * for items that aren't currently mounted in the DOM.
   */
  virtualItems?: VirtualItem[]

  /**
   * Callback when the highlighted item changes.
   * Useful for synchronizing with a virtualizer (e.g., scrollToIndex) or other UI state.
   * The third parameter contains event details including the reason for the change.
   */
  onHighlightChange?: (
    id: string | null,
    index: number,
    eventDetails: ComboboxHighlightChangeEventDetails,
  ) => void

  // ===== Layout =====
  /**
   * The layout mode for the combobox popup.
   *
   * - `'floating'` (default) - Standard dropdown positioning below/above the input
   * - `'input-embedded'` - Popup wraps around the input (macOS Spotlight-style).
   *   The input appears to be inside the popup at the top.
   *
   * When `'input-embedded'`:
   * - `data-input-embedded` attribute is added to Input, Positioner, Popup, and List
   * - Use CSS selectors like `[data-input-embedded]` to style components
   *
   * @default 'floating'
   */
  layout?: ComboboxLayout

  /**
   * Event handler called after any open/close animations have completed.
   * When `clearSearchOnClose="after-exit"` is set on Surface, the search
   * will be cleared before this callback is invoked.
   */
  onOpenChangeComplete?: (open: boolean) => void

  /**
   * Debug visualization options for submenu interaction heuristics.
   */
  debug?: PopupMenuDebugOptions

  children: React.ReactNode
}

/**
 * Groups all parts of the combobox.
 * Manages open state, selection state, input state, and provides context to children.
 * Doesn't render its own HTML element.
 *
 * @template Value - The type of the combobox value (can be a primitive or object)
 * @template Multiple - Whether multiple selection is enabled
 */
export function ComboboxRoot<
  Value = unknown,
  Multiple extends boolean | undefined = false,
>(props: ComboboxRootProps<Value, Multiple>): React.JSX.Element {
  const {
    // Open state
    open: openProp,
    onOpenChange,
    actionsRef,
    defaultOpen = false,
    // Single selection
    value: valueProp,
    defaultValue,
    onValueChange,
    // Multi selection
    multiple = false as Multiple,
    values: valuesProp,
    defaultValues,
    onValuesChange,
    // Object value support
    isItemEqualToValue = defaultItemEquality as ItemEqualityComparer<Value>,
    itemToStringLabel,
    itemToStringValue,
    // Input state
    inputValue: inputValueProp,
    defaultInputValue = '',
    onInputValueChange: onInputValueChangeProp,
    // Form integration
    name,
    form,
    required,
    disabled: disabledProp = false,
    placeholder = 'Search...',
    items,
    // Behavior
    modal = false,
    closeOnSelect: closeOnSelectProp,
    openOnFocus = true,
    getDismissExemptElements,
    // Virtualization
    virtualized = false,
    virtualItems,
    onHighlightChange: onHighlightChangeProp,
    // Layout
    layout = 'floating',
    // Animation callback
    onOpenChangeComplete: onOpenChangeCompleteProp,
    debug,
    children,
  } = props
  const onHighlightChange = useStableCallback(onHighlightChangeProp)
  const onInputValueChange = useStableCallback(onInputValueChangeProp)

  const handleHighlightChange =
    React.useCallback<PopupMenuHighlightChangeHandler>(
      (id, _node, index, details) =>
        onHighlightChange?.(
          id,
          index,
          details as ComboboxHighlightChangeEventDetails,
        ),
      [onHighlightChange],
    )

  // Generate a unique ID for the listbox
  const listId = React.useId()

  // ===== Element Refs for Positioning =====
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const inputWrapperRef = React.useRef<HTMLElement | null>(null)
  const clearRef = React.useRef<HTMLElement | null>(null)
  const iconRef = React.useRef<HTMLElement | null>(null)
  const [inputHeight, setInputHeight] = React.useState(0)
  const [inputWidth, setInputWidth] = React.useState(0)

  const setInputElement = React.useCallback(
    (element: HTMLInputElement | null) => {
      inputRef.current = element
      // Only use input dimensions if there's no wrapper
      if (element && !inputWrapperRef.current) {
        const rect = element.getBoundingClientRect()
        setInputHeight(rect.height)
        setInputWidth(rect.width)
      }
    },
    [],
  )

  const setInputWrapperElement = React.useCallback(
    (element: HTMLElement | null) => {
      inputWrapperRef.current = element
      // When wrapper is present, use its dimensions instead of input
      if (element) {
        const rect = element.getBoundingClientRect()
        setInputHeight(rect.height)
        setInputWidth(rect.width)
      }
    },
    [],
  )

  // ===== Field =====
  // An enclosing Base UI `Field.Root`, if any (`useFieldBinding`)
  const fieldBinding = useFieldBinding()

  // ===== Open State =====
  // The root's stores, controlled `open` and actions (`useMenuRoot`,
  // `useMenuRootActions`)
  const root = useMenuRoot({
    open: openProp,
    onOpenChange,
    defaultOpen,
    virtualized,
    items: virtualItems,
    onHighlightChange: handleHighlightChange,
    // A Field's `disabled` disables it too
    disabled: fieldBinding.field.disabled || disabledProp,
    // Its InputWrapper, Clear and Icon, as Base UI's combobox's input
    // group, clear and trigger: a press on one isn't outside it, in a
    // wrapper or not; then the consumer's
    getDismissExemptElements: () => [
      inputWrapperRef.current,
      clearRef.current,
      iconRef.current,
      ...(getDismissExemptElements?.() ?? []),
    ],
  })
  useMenuRootActions(root, actionsRef)
  const {
    store,
    handleOpenChange: baseHandleOpenChange,
    disabled: menuDisabled,
  } = root

  // ===== Selection =====
  // The value cell (single or multiple), the item text registry and the
  // hidden inputs, shared with Combobox and Select (`useFieldSelection`)
  const {
    value,
    values,
    onValueChange: handleValueChange,
    onValuesChange: handleValuesChange,
    itemTextRegistry,
    registerItemText,
    hiddenInputs,
  } = useFieldSelection<Value>({
    multiple: multiple as boolean,
    value: valueProp as Value | null | undefined,
    defaultValue: defaultValue as Value | null | undefined,
    onValueChange,
    values: valuesProp,
    defaultValues,
    onValuesChange,
    isItemEqualToValue,
    itemToStringValue,
    name,
    form,
    required,
    disabled: menuDisabled,
    binding: fieldBinding,
    controlRef: inputRef,
  })

  // ===== Input Value State =====
  const [internalInputValue, setInternalInputValue] =
    React.useState(defaultInputValue)
  const inputValue =
    inputValueProp !== undefined ? inputValueProp : internalInputValue

  const handleInputValueChange = React.useCallback(
    (newValue: string) => {
      if (inputValueProp === undefined) {
        setInternalInputValue(newValue)
      }
      onInputValueChange?.(newValue)
    },
    [inputValueProp, onInputValueChange],
  )

  // ===== Close on Select =====
  const closeOnSelect = closeOnSelectProp ?? !multiple

  // ===== Filter Mode State Machine =====
  // Controls how the search/filter value is determined.
  //
  // State transitions:
  // - Closed → open (no value) → { type: 'active' }
  // - Closed → open (with value) → { type: 'showAll' }
  // - Open + user types → { type: 'active' }
  // - Open → close → { type: 'frozen', search: <current> }
  //
  // We use a ref for synchronous access during close (to prevent flash of items).
  const filterModeRef = React.useRef<ComboboxFilterMode>({ type: 'active' })
  const [, setFilterModeState] = React.useState<ComboboxFilterMode>({
    type: 'active',
  })

  const setFilterMode = React.useCallback((mode: ComboboxFilterMode) => {
    filterModeRef.current = mode
    setFilterModeState(mode)
  }, [])

  // Read from ref for synchronous access
  const filterMode = filterModeRef.current

  const setFilterActive = React.useCallback(() => {
    // User is typing, switch to active filtering
    setFilterMode({ type: 'active' })
  }, [setFilterMode])

  // ===== Open/Close Helpers =====
  // Through the root's gate, which refuses to open a disabled combobox; the
  // check here only skips setting the filter mode up.
  const openCombobox = React.useCallback(() => {
    if (!menuDisabled) {
      // If opening with a selected value (single-select), show all items initially.
      // Otherwise, use active filtering.
      if (!multiple && value != null) {
        setFilterMode({ type: 'showAll' })
      } else {
        setFilterMode({ type: 'active' })
      }
      baseHandleOpenChange(true)
    }
  }, [menuDisabled, baseHandleOpenChange, multiple, value, setFilterMode])

  // A close the combobox asked for freezes the search once it happens, so
  // the list doesn't change while it animates out: at once when it applies,
  // or when a controlled `open` follows. A canceled or refused close leaves
  // the search as it is.
  const internalInputValueRef = React.useRef(internalInputValue)
  internalInputValueRef.current = internalInputValue
  const freezeOnCloseRef = React.useRef(false)
  useIsoLayoutEffect(
    () =>
      store.observe('open', (isOpen, wasOpen) => {
        if (isOpen === wasOpen) return
        const freeze = freezeOnCloseRef.current
        freezeOnCloseRef.current = false
        if (isOpen || !freeze) return
        // The effective search value, by the current filter mode:
        // - 'active': freeze to current inputValue
        // - 'showAll': freeze to '' (keep showing all items)
        // - 'frozen': keep the existing frozen value
        const currentMode = filterModeRef.current
        setFilterMode({
          type: 'frozen',
          search:
            currentMode.type === 'active'
              ? internalInputValueRef.current
              : currentMode.type === 'showAll'
                ? ''
                : currentMode.search,
        })
      }),
    [store, setFilterMode],
  )

  const requestClose = React.useCallback(
    (
      reason: PopupMenuOpenChangeReason,
      event: Event | undefined,
      engine: boolean,
    ) => {
      freezeOnCloseRef.current = true
      const result = askRootOpen(
        store,
        false,
        reason,
        event,
        engine ? { engine: true } : undefined,
      )
      // Only a close that's pending waits to freeze
      if (result !== 'controlled') freezeOnCloseRef.current = false
      return result
    },
    [store],
  )
  const closeCombobox = React.useCallback(
    (reason?: ComboboxOpenChangeEventDetails['reason'], event?: Event) => {
      // Cast is safe: closeCombobox only receives close-related reasons
      // which are a subset of PopupMenuOpenChangeReason. The combobox closes
      // itself (blur, a choice): an engine close, which goes through while
      // disabled
      requestClose(
        (reason as PopupMenuOpenChangeReason | undefined) ?? REASONS.none,
        event,
        true,
      )
    },
    [requestClose],
  )

  // Its popup layer's changes (its dismissals: a press outside, Escape,
  // focus leaving its popup), through the root's gate, a close freezing the
  // search as the combobox's own do. One that doesn't go through cancels
  // its details
  const handleLayerOpenChange = React.useCallback(
    (nextOpen: boolean, details: ComboboxOpenChangeEventDetails) => {
      const reason = details.reason as PopupMenuOpenChangeReason
      mirrorToBaseUI(
        nextOpen
          ? askRootOpen(store, true, reason, details.event)
          : // Escape in its input is the combobox closing itself, as its
            // input's own Escape was: an engine close, which goes through
            // while disabled. Escape elsewhere is a dismissal
            requestClose(
              reason,
              details.event,
              reason === REASONS.escapeKey &&
                details.event?.target === inputRef.current,
            ),
        details,
      )
    },
    [store, requestClose],
  )

  // ===== Combobox Context =====
  const comboboxContextValue: ComboboxContextValue<Value> = React.useMemo(
    () => ({
      multiple: multiple as boolean,
      value,
      values,
      onValueChange: handleValueChange,
      onValuesChange: handleValuesChange,
      isItemEqualToValue,
      itemToStringLabel,
      itemToStringValue,
      inputValue,
      onInputValueChange: handleInputValueChange,
      name,
      form,
      required,
      disabled: menuDisabled,
      placeholder,
      items,
      itemTextRegistry,
      registerItemText,
      listId,
      inputRef,
      setInputElement,
      inputWrapperRef,
      setInputWrapperElement,
      clearRef,
      iconRef,
      closeOnSelect,
      openOnFocus,
      openCombobox,
      closeCombobox,
      filterMode,
      setFilterActive,
      inputHeight,
      inputWidth,
      layout,
    }),
    [
      multiple,
      value,
      values,
      handleValueChange,
      handleValuesChange,
      isItemEqualToValue,
      itemToStringLabel,
      itemToStringValue,
      inputValue,
      handleInputValueChange,
      name,
      form,
      required,
      menuDisabled,
      placeholder,
      items,
      itemTextRegistry,
      registerItemText,
      listId,
      setInputElement,
      setInputWrapperElement,
      closeOnSelect,
      openOnFocus,
      openCombobox,
      closeCombobox,
      filterMode,
      setFilterActive,
      inputHeight,
      inputWidth,
      layout,
    ],
  )

  return (
    <ComboboxContext.Provider
      value={comboboxContextValue as ComboboxContextValue<unknown>}
    >
      <MenuRootLayer
        root={root}
        kind={LAYER_HOVERLESS_POPOVER}
        overlay={{
          onOpenChangeComplete: onOpenChangeCompleteProp,
          modal,
          // Its focus stays in its input: no focus guards around its popup,
          // so Tab out of the input goes by the page's order, as Base UI's
          // combobox has it
          focusGuards: false,
          // Its input's blur closes it, its own (as Base UI's combobox
          // input's): a consumer's handler can skip it
          focusOut: false,
          // Its modal backdrop cut out around its InputWrapper, else its
          // input, as Base UI's combobox cuts out its input group
          getCutout: () => inputWrapperRef.current ?? inputRef.current,
          // A mouse's press outside closes it as it starts, never a click,
          // as Base UI's combobox takes it (`sloppy`)
          closeOnOutsidePress: 'sloppy',
        }}
        onBaseUIOpenChange={handleLayerOpenChange}
        menuType="dropdown"
        externalFocus
        inputEmbedded={layout === 'input-embedded'}
        componentName="combobox"
        debug={debug}
        beside={hiddenInputs}
      >
        {children}
      </MenuRootLayer>
    </ComboboxContext.Provider>
  )
}

export namespace ComboboxRoot {
  export interface Props<
    Value = unknown,
    Multiple extends boolean | undefined = false,
  > extends ComboboxRootProps<Value, Multiple> {}
  export type OpenChangeEventDetails = ComboboxOpenChangeEventDetails
  export type HighlightChangeEventDetails = ComboboxHighlightChangeEventDetails
  export type Actions = PopupMenuRootActions
}
