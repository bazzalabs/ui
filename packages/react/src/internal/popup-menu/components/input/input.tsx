'use client'

import { useStableCallback } from '@base-ui/utils/useStableCallback'
import * as React from 'react'
import { useRender } from '../../../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../../../utils/types.js'
import {
  recordRenderArrival,
  useComposedHandler,
} from '../../../../utils/use-part.js'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import { useFocusOwner } from '../../contexts/focus-owner-context.js'
import { useMaybeSubmenuContext } from '../../contexts/submenu-context.js'
import { useMenuSurfaceSettings } from '../../contexts/surface-settings-context.js'
import {
  useMenuEnclosingSurface,
  useMenuSurfaceTier,
} from '../../contexts/surface-tier-context.js'
import { usePopupMenuKeyboard } from '../../hooks/use-popup-menu-keyboard.js'
import { useTierSubpage } from '../../hooks/use-tier-subpage.js'

export interface PopupMenuInputState extends Record<string, unknown> {
  /**
   * Whether the input is active (visible).
   * Only relevant when `hideUntilActive` is true.
   */
  active: boolean
}

export interface PopupMenuInputProps
  extends Omit<
    ComponentProps<'input', PopupMenuInput.State>,
    'value' | 'onChange' | 'type'
  > {
  /**
   * Controlled value for the search input.
   * If provided, this takes precedence over the Surface's search state.
   */
  value?: string

  /**
   * Callback when the input value changes.
   */
  onValueChange?: (value: string) => void

  /**
   * When true, the input is not rendered until the user starts typing.
   * The List receives focus initially, and typing a character activates the input.
   * Once activated, the input stays visible until the menu closes.
   * @default false
   */
  hideUntilActive?: boolean

  /**
   * When true, Backspace in an empty subpage input navigates back one page.
   * @default false
   */
  backspaceGoesBack?: boolean
}

/**
 * Search input for filtering popup menu items.
 * Handles keyboard navigation (Arrow keys, Ctrl+N/P, Enter).
 * Renders an `<input>` element.
 */
export const PopupMenuInput = /* @__PURE__ */ React.forwardRef<
  HTMLInputElement,
  PopupMenuInput.Props
>(function PopupMenuInput(props, forwardedRef) {
  const {
    value: controlledValue,
    onValueChange: onValueChangeProp,
    hideUntilActive = false,
    backspaceGoesBack = false,
    disabled: disabledProp = false,
    render,
    className,
    style,
    onKeyDown,
    onPointerDown,
    ...rest
  } = props
  const onValueChange = useStableCallback(onValueChangeProp)

  const { store, surfaceId } = useMenuEnclosingSurface()
  const levelTier = useMenuSurfaceTier('listbox')
  const { depth } = levelTier
  const settings = useMenuSurfaceSettings('listbox')
  const { closeAll } = settings
  const submenuContext = useMaybeSubmenuContext()
  const subpageContext = useTierSubpage(levelTier)
  const popupMenuDisabled = settings.disabled
  const disabled = popupMenuDisabled || disabledProp
  const focusOwnerStore = useFocusOwner()
  const internalRef = React.useRef<HTMLInputElement>(null)

  // Get values from store
  const search = store.useState('search')
  const highlightedId = store.useState('highlightedId')
  const listId = store.context.listId
  const inputId = store.context.inputId

  // Register hideUntilActive mode
  React.useEffect(() => {
    store.setHideUntilActive(hideUntilActive)
    return () => store.setHideUntilActive(false)
  }, [store, hideUntilActive])

  // Subscribe to inputActive and pendingSearch state
  const inputActive = store.useState('inputActive')
  const pendingSearch = store.useState('pendingSearch')

  // Determine if we should render
  const shouldRender = !hideUntilActive || inputActive

  // Register that an Input is present - ONLY when actually rendering
  // This ensures List handles keyboard when Input is hidden
  React.useEffect(() => {
    if (!shouldRender) {
      return // Don't register when hidden
    }
    store.setHasInput(true)
    return () => store.setHasInput(false)
  }, [store, shouldRender])

  // Determine the actual value (controlled input prop > controlled surface > uncontrolled)
  const isInputControlled = controlledValue !== undefined
  const displayValue = isInputControlled ? controlledValue : search

  // Consume pending search on activation
  React.useEffect(() => {
    if (pendingSearch && internalRef.current) {
      // Always sync to store for filtering/highlighting, even in controlled mode
      store.setSearch(pendingSearch)
      onValueChange?.(pendingSearch)
      // Clear pending search
      store.setPendingSearch('')
      // Focus the input
      internalRef.current.focus()
    }
  }, [pendingSearch, store, onValueChange])

  const handleChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = event.target.value

      // Always sync to store for filtering/highlighting, even in controlled mode
      store.setSearch(newValue)
      onValueChange?.(newValue)
    },
    [onValueChange, store],
  )

  // A direct press on the input is an explicit "enter" action: make its
  // surface the focus owner synchronously — the move-based reclaim in Surface
  // is not guaranteed to have fired (e.g. a stationary click).
  // It runs after the consumer's handler, which `preventBaseUIHandler()` in
  // skips it (`useComposedHandler`).
  const handleOwnPointerDown = React.useCallback(() => {
    if (disabled) {
      return
    }
    if (focusOwnerStore.state.ownerId !== surfaceId) {
      focusOwnerStore.setOwnerId(surfaceId)
    }
  }, [disabled, focusOwnerStore, surfaceId])
  const handlePointerDown = useComposedHandler(
    onPointerDown,
    handleOwnPointerDown,
  )

  // Use centralized keyboard navigation hook
  const { handleKeyDown: handleMenuKeyDown } = usePopupMenuKeyboard({
    store,
    surfaceId,
    focusOwnerStore,
    depth,
    submenuContext,
    subpageContext,
    enabled: true,
    disabled,
    enableTypeToSearch: false,
    closeAll,
  })

  // Backspace in an empty input goes back a subpage, else the menu's keys.
  // After the consumer's handler (`useComposedHandler`): its
  // `preventBaseUIHandler()` skips both.
  const handleOwnKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (
        backspaceGoesBack &&
        event.key === 'Backspace' &&
        !event.repeat &&
        // Never navigate during IME composition — Backspace edits the
        // composition buffer (mirrors the guard in useListboxKeyboard).
        !event.nativeEvent.isComposing &&
        event.keyCode !== 229 &&
        displayValue === '' &&
        subpageContext
      ) {
        const didGoBack = subpageContext.goBack()
        if (didGoBack) {
          event.preventDefault()
          if (subpageContext.parentSurfaceId) {
            focusOwnerStore.setOwnerId(subpageContext.parentSurfaceId)
          }
          return
        }
      }
      handleMenuKeyDown(event)
    },
    [
      backspaceGoesBack,
      displayValue,
      subpageContext,
      focusOwnerStore,
      handleMenuKeyDown,
    ],
  )
  const handleKeyDown = useComposedHandler(onKeyDown, handleOwnKeyDown)

  const state: PopupMenuInput.State = React.useMemo(
    () => ({
      active: inputActive,
    }),
    [inputActive],
  )

  // Get component name for slot attribute
  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(componentName, 'input')

  const element = useRender({
    render: recordRenderArrival(render, { onKeyDown: handleKeyDown }),
    ref: [internalRef, forwardedRef],
    state,
    props: {
      ...rest,
      ...(slotAttr ? { [slotAttr]: '' } : {}),
      id: inputId,
      type: 'text',
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': true,
      'aria-controls': listId,
      'aria-activedescendant': highlightedId ?? undefined,
      autoComplete: 'off',
      autoCorrect: 'off',
      spellCheck: false,
      disabled,
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
      value: displayValue,
      onChange: handleChange,
      onKeyDown: handleKeyDown,
      onPointerDown: handlePointerDown,
    },
    defaultTagName: 'input',
  })

  // Don't render if hideUntilActive is enabled and not yet active
  if (!shouldRender) {
    return null
  }

  return element
})

export namespace PopupMenuInput {
  export type State = PopupMenuInputState
  export interface Props extends PopupMenuInputProps {}
}
