'use client'

import * as React from 'react'
import {
  useMenuElement,
  useMenuSurfaceSettings,
  useMenuSurfaceTier,
} from '../../internal/popup-menu/members.js'
import { useRender } from '../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../utils/types.js'
import {
  recordRenderArrival,
  useComposedHandler,
} from '../../utils/use-part.js'
import { useComboboxContext } from '../contexts/combobox-context.js'
import { ComboboxInputWrapperDataAttributes } from './input-wrapper.data-attrs.js'
import { ComboboxInputWrapperContext } from './input-wrapper-context.js'

export { ComboboxInputWrapperDataAttributes }

export interface ComboboxInputWrapperState extends Record<string, unknown> {
  /**
   * Whether the combobox popup is open.
   */
  open: boolean
}

export interface ComboboxInputWrapperProps
  extends ComponentProps<'div', ComboboxInputWrapper.State> {}

/**
 * What a press on the wrapper leaves alone, as Base UI's combobox input
 * group does: an interactive element in it (the Clear, the Icon, the
 * input itself).
 */
const INTERACTIVE =
  'button,a[href],[role="button"],select,[tabindex]:not([tabindex="-1"]),' +
  "input:not([type='hidden']):not([disabled])," +
  "[contenteditable]:not([contenteditable='false']),textarea:not([disabled])"

const stateAttributesMapping = {
  open: (value: unknown): Record<string, string> | null =>
    value ? { [ComboboxInputWrapperDataAttributes.open]: '' } : null,
}

/**
 * A wrapper component for the Combobox.Input and Combobox.Icon.
 * Provides relative positioning context and manages z-index for input-embedded layouts.
 * Use this to position icons or other elements inside/over the input.
 *
 * Renders a `<div>` element with `position: relative`.
 */
export const ComboboxInputWrapper = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  ComboboxInputWrapper.Props
>(function ComboboxInputWrapper(props, forwardedRef) {
  const { render, className, style, children, ...rest } = props

  const { store } = useMenuSurfaceTier()
  const comboboxContext = useComboboxContext()
  const open = store.useState('open')
  const menuDisabled = useMenuSurfaceSettings().disabled

  // A press on the wrapper beside the input (not on an interactive element
  // in it) keeps focus in the input, as Base UI's combobox input group: its
  // default is prevented and the input focused, so it's no outside press
  // and the popup stays open. After the consumer's handler, which skips it
  // with `preventBaseUIHandler()`
  const handleOwnMouseDown = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      // An interactive element in the wrapper only: one around it (a
      // focusable card) leaves the press the wrapper's
      const hit = (event.target as Element).closest?.(INTERACTIVE)
      if (
        hit &&
        hit !== event.currentTarget &&
        event.currentTarget.contains(hit)
      ) {
        return
      }
      event.preventDefault()
      if (comboboxContext.disabled || menuDisabled) return
      comboboxContext.inputRef.current?.focus()
    },
    [comboboxContext, menuDisabled],
  )
  const handleMouseDown = useComposedHandler(
    rest.onMouseDown,
    handleOwnMouseDown,
  )

  const state: ComboboxInputWrapper.State = React.useMemo(
    () => ({ open }),
    [open],
  )

  // When input-embedded layout, apply higher z-index to ensure
  // the wrapper (and its children like Icon) appear above the popup
  const inputEmbeddedStyles: React.CSSProperties =
    comboboxContext.layout === 'input-embedded'
      ? { position: 'relative', zIndex: 1 }
      : { position: 'relative' }

  // Register wrapper element for positioning (used as anchor instead of input)
  const mergedRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      comboboxContext.setInputWrapperElement(node)
      if (typeof forwardedRef === 'function') {
        forwardedRef(node)
      } else if (forwardedRef) {
        forwardedRef.current = node
      }
    },
    [forwardedRef, comboboxContext],
  )

  // The wrapper anchors the popup: a press on it isn't an outside press
  const triggerRef = useMenuElement('trigger')

  const element = useRender({
    // Its press runs when a `render` element's handler skips it too
    render: recordRenderArrival(render, { onMouseDown: rest.onMouseDown }),
    ref: [mergedRef, triggerRef],
    state,
    stateAttributesMapping,
    props: {
      ...rest,
      [ComboboxInputWrapperDataAttributes.slot]: '',
      className: resolveClassName(className, state),
      style: { ...inputEmbeddedStyles, ...resolveStyle(style, state) },
      onMouseDown: handleMouseDown,
      children,
    },
    defaultTagName: 'div',
  })

  return (
    <ComboboxInputWrapperContext.Provider value={true}>
      {element}
    </ComboboxInputWrapperContext.Provider>
  )
})

export namespace ComboboxInputWrapper {
  export type State = ComboboxInputWrapperState
  export interface Props extends ComboboxInputWrapperProps {}
}
