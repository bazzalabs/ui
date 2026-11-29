'use client'

import type * as React from 'react'

// ============================================================================
// Base UI's `useButton` rules for an element that acts as a button, outside
// a composite (UI-772): what a trigger renders as a native `<button>` or as
// another element (`nativeButton: false`), disabled or not. Ported so our
// own trigger doesn't render through Base UI's (UI-701 drops Base UI).
// ============================================================================

export interface OverlayButtonOptions {
  disabled: boolean
  /** Whether it renders a native `<button>`. */
  native: boolean
}

/**
 * A click with the key's modifiers, as Base UI dispatches one for a key that
 * presses a button (`detail` 0, as the browser's own for a key).
 */
function dispatchClick(target: Element, source: React.KeyboardEvent): void {
  const View = target.ownerDocument.defaultView ?? window
  target.dispatchEvent(
    new View.PointerEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: 0,
      shiftKey: source.shiftKey,
      ctrlKey: source.ctrlKey,
      altKey: source.altKey,
      metaKey: source.metaKey,
    }),
  )
}

const isLink = (element: Element) =>
  element.tagName === 'A' && Boolean((element as HTMLAnchorElement).href)

/**
 * The button's own handlers, after the consumer's (skipped by its
 * `preventBaseUIHandler()`), as Base UI's `useButton`'s: a disabled one
 * prevents a click and a press; another element than a `<button>` presses
 * on Enter (keydown) and Space (keyup), unless something prevented the key,
 * as a native button would cancel its activation.
 */
export function buttonHandlers(options: OverlayButtonOptions) {
  const { disabled, native } = options
  return {
    onClick(event: React.MouseEvent) {
      if (disabled) event.preventDefault()
    },
    onPointerDown(event: React.PointerEvent) {
      if (disabled) event.preventDefault()
    },
    onKeyDown(event: React.KeyboardEvent) {
      if (disabled || native) return
      const target = event.currentTarget
      if (event.target !== target) return
      if (event.key === ' ') {
        // Space presses on keyup; its keydown would scroll the page
        event.preventDefault()
        return
      }
      // A link presses on Enter itself
      if (event.key !== 'Enter' || isLink(target) || event.defaultPrevented) {
        return
      }
      event.preventDefault()
      dispatchClick(target, event)
    },
    onKeyUp(event: React.KeyboardEvent) {
      if (disabled || native) return
      const target = event.currentTarget
      if (event.target !== target || event.key !== ' ') return
      if (event.defaultPrevented) return
      dispatchClick(target, event)
    },
  }
}
