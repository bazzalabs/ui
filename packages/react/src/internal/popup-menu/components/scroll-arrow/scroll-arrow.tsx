'use client'

import * as React from 'react'
import { useRender } from '../../../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../../../utils/types.js'
import {
  composeHandlers,
  recordRenderArrival,
  thenAlways,
} from '../../../../utils/use-part.js'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import { useMenuEnclosingSurface } from '../../contexts/surface-tier-context.js'
import { PopupMenuScrollArrowDataAttributes } from './scroll-arrow.data-attrs.js'

export { PopupMenuScrollArrowDataAttributes }

type Direction = 'up' | 'down'

export interface PopupMenuScrollArrowState extends Record<string, unknown> {
  /**
   * The scroll direction this arrow controls.
   */
  direction: Direction
  /**
   * Whether there is content to scroll in this direction.
   */
  visible: boolean
}

export interface PopupMenuScrollArrowProps
  extends ComponentProps<'div', PopupMenuScrollArrow.State> {
  /**
   * The direction to scroll when hovering over this arrow.
   */
  direction: Direction
  /**
   * Whether to keep the element mounted when there's nothing to scroll.
   * When false (default), the element is not rendered.
   * When true, the element is rendered but can be styled via `data-visible="false"`.
   * @default false
   */
  keepMounted?: boolean
  /**
   * Scroll speed in pixels per frame.
   * @default 10
   */
  scrollSpeed?: number
}

const stateAttributesMapping = {
  direction: (value: unknown): Record<string, string> | null =>
    value
      ? { [PopupMenuScrollArrowDataAttributes.direction]: String(value) }
      : null,
  visible: (value: unknown): Record<string, string> | null => ({
    'data-visible': value ? 'true' : 'false',
  }),
}

/**
 * Base scroll arrow component used by ScrollUpArrow and ScrollDownArrow.
 * Shows when there is content to scroll in the specified direction.
 * Scrolls the list continuously while pointer is over it.
 * Renders a `<div>` element.
 */
export const PopupMenuScrollArrow = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuScrollArrow.Props
>(function PopupMenuScrollArrow(props, forwardedRef) {
  const {
    direction,
    keepMounted = false,
    scrollSpeed = 10,
    render,
    className,
    style,
    children,
    onPointerEnter,
    onPointerLeave,
    ...rest
  } = props

  const { store } = useMenuEnclosingSurface()
  const [visible, setVisible] = React.useState(false)
  const scrollingRef = React.useRef(false)
  const rafRef = React.useRef<number | null>(null)

  // Scroll arrows are a hover-only affordance, so they're disabled for touch
  // opens (matches Base UI). Tracked via the shared store's openMethod.
  const openMethod = store.useState('openMethod')
  const isTouch = openMethod === 'touch'

  // Check if there's content to scroll in this direction
  const checkVisibility = React.useCallback(() => {
    if (isTouch) {
      setVisible(false)
      return
    }

    const listRef = store.context.refs.listRef
    const list = listRef?.current
    if (!list) {
      setVisible(false)
      return
    }

    if (direction === 'up') {
      // Visible when not at top
      setVisible(list.scrollTop > 0)
    } else {
      // Visible when not at bottom
      const atBottom =
        list.scrollTop + list.clientHeight >= list.scrollHeight - 1
      setVisible(!atBottom)
    }
  }, [store, direction, isTouch])

  // Set up scroll listener on the list
  React.useEffect(() => {
    const listRef = store.context.refs.listRef
    const list = listRef?.current
    if (!list) return

    // Initial check
    checkVisibility()

    // Listen for scroll events
    list.addEventListener('scroll', checkVisibility, { passive: true })

    // Also check on resize (content might change)
    const resizeObserver = new ResizeObserver(checkVisibility)
    resizeObserver.observe(list)

    return () => {
      list.removeEventListener('scroll', checkVisibility)
      resizeObserver.disconnect()
    }
  }, [store, checkVisibility])

  // Also recheck when items change (filteredCount changes)
  const filteredCount = store.useState('filteredCount')
  // biome-ignore lint/correctness/useExhaustiveDependencies(filteredCount): filteredCount is an intentional trigger dep — visibility must be rechecked whenever the item count changes
  React.useEffect(() => {
    // Delay to allow DOM to update
    requestAnimationFrame(checkVisibility)
  }, [filteredCount, checkVisibility])

  // Continuous scrolling while pointer is over
  const startScrolling = React.useCallback(() => {
    scrollingRef.current = true

    const scroll = () => {
      if (!scrollingRef.current) return

      const listRef = store.context.refs.listRef
      const list = listRef?.current
      if (list) {
        const delta = direction === 'up' ? -scrollSpeed : scrollSpeed
        list.scrollTop += delta
      }

      rafRef.current = requestAnimationFrame(scroll)
    }

    rafRef.current = requestAnimationFrame(scroll)
  }, [store, direction, scrollSpeed])

  const stopScrolling = React.useCallback(() => {
    scrollingRef.current = false
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  // Clean up on unmount
  React.useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  const state: PopupMenuScrollArrow.State = React.useMemo(
    () => ({ direction, visible }),
    [direction, visible],
  )

  // Determine if we should render
  const shouldRender = visible || keepMounted

  // Get component name for slot attribute
  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(
    componentName,
    direction === 'up' ? 'scroll-up-arrow' : 'scroll-down-arrow',
  )

  // After the consumer's handler: its `preventBaseUIHandler()` skips the
  // scrolling an enter starts (`composeHandlers`), never the stop a leave
  // makes (`thenAlways`), which would leave the list scrolling with the
  // pointer gone.
  const handlePointerEnter = composeHandlers(onPointerEnter, startScrolling)
  const handlePointerLeave = thenAlways(onPointerLeave, stopScrolling)

  return useRender({
    render: recordRenderArrival(render, {
      onPointerEnter: handlePointerEnter,
      onPointerLeave: handlePointerLeave,
    }),
    ref: forwardedRef,
    state,
    stateAttributesMapping,
    props: {
      ...rest,
      ...(slotAttr ? { [slotAttr]: '' } : {}),
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
      onPointerEnter: handlePointerEnter,
      onPointerLeave: handlePointerLeave,
      children,
    },
    defaultTagName: 'div',
    enabled: shouldRender,
  })
})

export namespace PopupMenuScrollArrow {
  export type State = PopupMenuScrollArrowState
  export interface Props extends PopupMenuScrollArrowProps {}
}

// ============================================================================
// Convenience Components
// ============================================================================

export interface PopupMenuScrollUpArrowProps
  extends Omit<PopupMenuScrollArrowProps, 'direction'> {}

/**
 * A scroll indicator that appears when there's content above.
 * Scrolls the list up continuously while pointer is over it.
 * Renders a `<div>` element.
 */
export const PopupMenuScrollUpArrow = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuScrollUpArrow.Props
>(function PopupMenuScrollUpArrow(props, forwardedRef) {
  return <PopupMenuScrollArrow ref={forwardedRef} direction="up" {...props} />
})

export namespace PopupMenuScrollUpArrow {
  export type State = PopupMenuScrollArrowState
  export interface Props extends PopupMenuScrollUpArrowProps {}
}

export interface PopupMenuScrollDownArrowProps
  extends Omit<PopupMenuScrollArrowProps, 'direction'> {}

/**
 * A scroll indicator that appears when there's content below.
 * Scrolls the list down continuously while pointer is over it.
 * Renders a `<div>` element.
 */
export const PopupMenuScrollDownArrow = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuScrollDownArrow.Props
>(function PopupMenuScrollDownArrow(props, forwardedRef) {
  return <PopupMenuScrollArrow ref={forwardedRef} direction="down" {...props} />
})

export namespace PopupMenuScrollDownArrow {
  export type State = PopupMenuScrollArrowState
  export interface Props extends PopupMenuScrollDownArrowProps {}
}
