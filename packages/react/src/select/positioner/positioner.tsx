'use client'

import * as React from 'react'
import {
  type OverlayPlacementProps,
  OverlayPositioner,
  type OverlayPositionerState,
  useMenuElement,
  useMenuSurfaceSettings,
  useMenuSurfaceTier,
} from '../../internal/popup-menu/members.js'
import { useDirection } from '../../utils/base-ui-direction.js'
import { clamp } from '../../utils/clamp.js'
import { REASONS } from '../../utils/events/index.js'
import { composeStyle } from '../../utils/resolve-state-props.js'
import { getScale, normalizeRect, normalizeSize } from '../../utils/scale.js'
import {
  getMaxScrollOffset,
  SCROLL_EDGE_TOLERANCE_PX,
} from '../../utils/scroll-edges.js'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../utils/types.js'
import { useSelectContext } from '../contexts/select-context.js'
import {
  type Align,
  SelectPositionerContext,
  type SelectPositionerContextValue,
  type Side,
} from '../contexts/select-positioner-context.js'
import {
  type AlignmentResult,
  computeAlignment,
  computeScrollGrowth,
  DEFAULT_MARGIN,
  DEFAULT_MIN_HEIGHT,
} from './alignment.js'
import { SelectPositionerDataAttributes } from './positioner.data-attrs.js'

export { SelectPositionerDataAttributes }

// ============================================================================
// Types
// ============================================================================

export interface SelectPositionerState
  extends Omit<OverlayPositionerState, 'align'> {
  /** How the popup is aligned on its side. */
  align: Align
}

export interface SelectPositionerProps
  extends WithPreventableBaseHandlers<
      ComponentProps<'div', SelectPositioner.State>
    >,
    Omit<OverlayPlacementProps, 'align' | 'listStartOffset'> {
  /**
   * How to align the popup against the trigger on its side, while it isn't
   * aligned with the trigger.
   * @default 'start'
   */
  align?: Align | undefined
  /**
   * Whether the positioner overlaps the trigger so the selected item's text is
   * aligned with the trigger's value text (a native-select feel).
   *
   * Only applies to mouse/pen/keyboard input. When disabled, the popup falls
   * back to standard anchored positioning on the configured `side`. It is
   * automatically disabled when:
   * - the select is searchable — a `Select.Input` is present (a `hideUntilActive`
   *   input counts once it activates), so the filtered list anchors to the
   *   trigger like a combobox;
   * - the select was opened by touch (the full list is shown instead);
   * - the trigger is too close to a viewport edge; or
   * - there isn't enough room for a reasonably sized popup.
   *
   * @default true
   */
  alignItemWithTrigger?: boolean
}

interface AlignmentPlacement {
  left: number
  top: number | null
  bottom: number | null
  marginTop: number
  marginBottom: number
}

// ============================================================================
// Component
// ============================================================================

/**
 * Positions the select popup against its trigger.
 *
 * When `alignItemWithTrigger` is active, the popup overlaps the trigger so the
 * selected item's text lines up with the trigger's value, the list is
 * pre-scrolled to that item, and the popup is sized/anchored to fit the
 * viewport (Base UI parity). Otherwise it delegates to the standard anchored
 * positioning of its popup layer's positioner.
 *
 * Renders a `<div>` element.
 */
export const SelectPositioner = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  SelectPositioner.Props
>(function SelectPositioner(props, forwardedRef) {
  const {
    alignItemWithTrigger = true,
    side: sideProp = 'bottom',
    align: alignProp = 'start',
    sideOffset = 0,
    render,
    className,
    style,
    children,
    ...rest
  } = props

  const tier = useMenuSurfaceTier()
  const selectContext = useSelectContext()
  const direction = useDirection() === 'rtl' ? 'rtl' : 'ltr'

  const store = tier.store
  const { closeAll } = useMenuSurfaceSettings()
  const open = store.useState('open')
  const openMethod = store.useState('openMethod')
  // True whenever a search input is actually rendered in the Surface (an
  // always-visible input, or a `hideUntilActive` input once it activates).
  const hasInput = store.useState('hasInput')

  // `controlled*` reflects the prop plus any runtime fallback to standard
  // positioning. Alignment additionally requires a non-touch open and no search
  // input present: once the list is searchable, the "align selected item with
  // the trigger" premise breaks down (the selection can be filtered out), so we
  // defer to standard anchored positioning (Base UI parity: Select aligns,
  // Combobox anchors).
  const [controlledAlignItemWithTrigger, setControlledAlignItemWithTrigger] =
    React.useState(alignItemWithTrigger)
  const alignItemWithTriggerActive =
    controlledAlignItemWithTrigger && openMethod !== 'touch' && !hasInput

  const [positioned, setPositioned] = React.useState(false)
  const [placement, setPlacement] = React.useState<AlignmentPlacement | null>(
    null,
  )

  const positionerRef = React.useRef<HTMLDivElement | null>(null)
  const scrollUpArrowRef = React.useRef<HTMLDivElement | null>(null)
  const scrollDownArrowRef = React.useRef<HTMLDivElement | null>(null)
  const reachedMaxHeightRef = React.useRef(false)
  const initialPlacedRef = React.useRef(false)

  // Remove the imperative styles we apply during alignment so the element can
  // return to standard positioning (on fallback or after close).
  const clearImperativeStyles = React.useCallback(() => {
    const positioner = positionerRef.current
    const popup = store.context.refs.popupRef.current
    if (positioner) {
      positioner.style.height = ''
    }
    if (popup) {
      popup.style.height = ''
      popup.style.removeProperty('--transform-origin')
    }
    reachedMaxHeightRef.current = false
    initialPlacedRef.current = false
  }, [store])

  // Reset after the close animation completes so positioning is preserved
  // during the exit transition.
  const resetPositioningState = React.useCallback(() => {
    clearImperativeStyles()
    setControlledAlignItemWithTrigger(alignItemWithTrigger)
    setPositioned(false)
    setPlacement(null)
  }, [alignItemWithTrigger, clearImperativeStyles])

  React.useEffect(() => {
    const cleanup = selectContext.registerResetPositioningCallback(
      resetPositioningState,
    )
    return cleanup
  }, [selectContext, resetPositioningState])

  // Measure, compute, and apply the aligned placement.
  const runAlignment = React.useCallback(() => {
    // A search input registered after this pass was scheduled (e.g. an
    // always-visible input mounting on open): skip aligning and let the bail
    // effect hand off to anchored positioning.
    if (store.state.hasInput) {
      return
    }

    const positioner = positionerRef.current
    const trigger = selectContext.triggerRef.current
    const popup = store.context.refs.popupRef.current
    const scroller = store.context.refs.listRef.current

    if (!positioner || !trigger || !popup || !scroller) {
      return
    }

    // Prefer the selected item's text; fall back to the first item when there
    // is no selection. Re-validate connectedness (items may have remounted).
    let textElement = selectContext.selectedItemTextRef.current
    if (!textElement?.isConnected) {
      const firstItemText = selectContext.firstItemTextRef.current
      textElement = firstItemText?.isConnected ? firstItemText : null
    }
    const valueElement = selectContext.valueRef.current

    // Neutralize any popup transform (entry animation / starting-style) so
    // measured geometry isn't skewed.
    const restoreTransforms = unsetTransformStyles(popup)

    let result: AlignmentResult
    try {
      const win = ownerWindow(positioner)
      const doc = positioner.ownerDocument
      const scale = getScale(trigger)

      const positionerStyles = win.getComputedStyle(positioner)
      const popupStyles = win.getComputedStyle(popup)

      result = computeAlignment({
        triggerRect: normalizeRect(trigger.getBoundingClientRect(), scale),
        positionerRect: normalizeRect(
          positioner.getBoundingClientRect(),
          scale,
        ),
        valueRect: valueElement
          ? normalizeRect(valueElement.getBoundingClientRect(), scale)
          : null,
        textRect: textElement
          ? normalizeRect(textElement.getBoundingClientRect(), scale)
          : null,
        scrollHeight: scroller.scrollHeight,
        documentClientHeight: doc.documentElement.clientHeight,
        documentClientWidth: doc.documentElement.clientWidth,
        marginTop:
          Number.parseFloat(positionerStyles.marginTop) || DEFAULT_MARGIN,
        marginBottom:
          Number.parseFloat(positionerStyles.marginBottom) || DEFAULT_MARGIN,
        minHeight:
          Number.parseFloat(positionerStyles.minHeight) || DEFAULT_MIN_HEIGHT,
        maxPopupHeight: getMaxPopupHeight(popupStyles),
        borderBottom: Number.parseFloat(popupStyles.borderBottomWidth) || 0,
        direction,
      })

      // Safari mispositions fixed popups while pinch-zoomed; fall back.
      const isPinchZoomed =
        (win.visualViewport?.scale ?? 1) !== 1 && isWebkit(win)

      if (result.fallback || isPinchZoomed) {
        setControlledAlignItemWithTrigger(false)
        setPositioned(true)
        return
      }

      // Imperative styles: height/scroll are mutated here (and, later, on
      // scroll) and must not be owned by React's style reconciliation.
      positioner.style.height = `${result.height}px`
      popup.style.height = '100%'
      if (result.transformOrigin) {
        popup.style.setProperty('--transform-origin', result.transformOrigin)
      }
      scroller.scrollTop = result.scrollTop
      reachedMaxHeightRef.current = result.reachedMaxHeight
      initialPlacedRef.current = true
    } finally {
      restoreTransforms()
    }

    setPlacement({
      left: result.left,
      top: result.isTopPositioned ? result.top : null,
      bottom: result.isTopPositioned ? null : 0,
      marginTop: result.marginTop,
      marginBottom: result.marginBottom,
    })
    setPositioned(true)
  }, [store, selectContext, direction])

  // Initial alignment once the popup is open. We use a passive effect (not
  // layout) because the popup/list elements register with the store in their
  // own effects, which run before this parent effect; `visibility: hidden`
  // keeps the measuring pass from flashing.
  React.useEffect(() => {
    if (!open || !alignItemWithTriggerActive || positioned) {
      return
    }
    runAlignment()
  }, [open, alignItemWithTriggerActive, positioned, runAlignment])

  // When a search input appears while open (always-visible on open, or a
  // `hideUntilActive` input activating), alignment switches off. Clear the
  // imperative styles from any aligned pass so the handoff to standard anchored
  // positioning is clean.
  React.useEffect(() => {
    if (open && !alignItemWithTriggerActive) {
      clearImperativeStyles()
    }
  }, [open, alignItemWithTriggerActive, clearImperativeStyles])

  // Aligned, fixed-position popups don't track the anchor; a viewport resize
  // would leave them stale, so close instead (Base UI parity).
  React.useEffect(() => {
    if (!open || !alignItemWithTriggerActive) {
      return
    }
    const positioner = positionerRef.current
    const win = positioner ? ownerWindow(positioner) : window
    const handleResize = (event: UIEvent) => {
      closeAll(REASONS.none, event)
    }
    win.addEventListener('resize', handleResize)
    return () => {
      win.removeEventListener('resize', handleResize)
    }
  }, [open, alignItemWithTriggerActive, closeAll])

  // Grow the popup toward the viewport edge as the user scrolls (native-select
  // feel): scroll input first expands the popup until it reaches the maximum
  // available height, after which it scrolls normally. Mutates height/scrollTop
  // imperatively so there's no re-render per scroll frame.
  const handleScroll = React.useCallback(
    (scroller: HTMLElement) => {
      const positioner = positionerRef.current
      const popup = store.context.refs.popupRef.current
      if (!positioner || !popup || !initialPlacedRef.current) {
        return
      }
      // Once fully grown (or no longer aligned), the list scrolls normally.
      if (reachedMaxHeightRef.current || !alignItemWithTriggerActive) {
        return
      }

      const isTopPositioned = positioner.style.top === '0px'
      const isBottomPositioned = positioner.style.bottom === '0px'
      if (!isTopPositioned && !isBottomPositioned) {
        return
      }

      const win = ownerWindow(positioner)
      const doc = positioner.ownerDocument
      const scale = getScale(positioner)
      const currentHeight = normalizeSize(
        positioner.getBoundingClientRect().height,
        'y',
        scale,
      )
      const positionerStyles = win.getComputedStyle(positioner)
      const marginTop = Number.parseFloat(positionerStyles.marginTop) || 0
      const marginBottom = Number.parseFloat(positionerStyles.marginBottom) || 0
      const maxPopupHeight = getMaxPopupHeight(win.getComputedStyle(popup))
      const maxAvailableHeight = Math.min(
        doc.documentElement.clientHeight - marginTop - marginBottom,
        maxPopupHeight,
      )

      const result = computeScrollGrowth({
        isTopPositioned,
        currentHeight,
        scrollTop: scroller.scrollTop,
        maxScrollTop: getMaxScrollOffset(
          scroller.scrollHeight,
          scroller.clientHeight,
        ),
        maxAvailableHeight,
      })

      if (result.height != null) {
        positioner.style.height = `${result.height}px`
      }

      switch (result.scroll.kind) {
        case 'set':
          scroller.scrollTop = result.scroll.value
          break
        case 'max': {
          const nextMax = getMaxScrollOffset(
            scroller.scrollHeight,
            scroller.clientHeight,
          )
          if (
            Math.abs(scroller.scrollTop - nextMax) > SCROLL_EDGE_TOLERANCE_PX
          ) {
            scroller.scrollTop = nextMax
          }
          break
        }
        case 'clamp': {
          const nextMax = getMaxScrollOffset(
            scroller.scrollHeight,
            scroller.clientHeight,
          )
          const target = clamp(result.scroll.value, 0, nextMax)
          if (
            Math.abs(scroller.scrollTop - target) > SCROLL_EDGE_TOLERANCE_PX
          ) {
            scroller.scrollTop = target
          }
          break
        }
        default:
          break
      }

      if (result.reachedMaxHeight) {
        reachedMaxHeightRef.current = true
      }
    },
    [store, alignItemWithTriggerActive],
  )

  // Drive the grow-on-scroll handler from the scroller's scroll events. The
  // existing scroll arrows nudge `scrollTop`, so they feed growth for free.
  React.useEffect(() => {
    if (!open || !alignItemWithTriggerActive || !positioned) {
      return
    }
    const scroller = store.context.refs.listRef.current
    if (!scroller) {
      return
    }
    const onScroll = () => handleScroll(scroller)
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
    }
  }, [open, alignItemWithTriggerActive, positioned, handleScroll, store])

  const renderedSide: Side | 'none' = alignItemWithTriggerActive
    ? 'none'
    : (sideProp as Side)

  const contextValue: SelectPositionerContextValue = React.useMemo(
    () => ({
      alignItemWithTriggerActive,
      side: renderedSide,
      align: alignProp as Align,
      scrollUpArrowRef,
      scrollDownArrowRef,
      setAlignItemWithTriggerActive: setControlledAlignItemWithTrigger,
      resetPositioningState,
    }),
    [
      alignItemWithTriggerActive,
      renderedSide,
      alignProp,
      resetPositioningState,
    ],
  )

  const registerPositioner = useMenuElement('positioner')
  const mergedRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      positionerRef.current = node
      registerPositioner(node)
      if (typeof forwardedRef === 'function') {
        forwardedRef(node)
      } else if (forwardedRef) {
        forwardedRef.current = node
      }
    },
    [forwardedRef, registerPositioner],
  )

  // Hidden (but laid out) while measuring so the pass doesn't flash.
  const shouldHide = open && alignItemWithTriggerActive && !positioned

  // React-owned styles in alignment mode. These explicitly override the
  // anchored styles its popup layer's positioner applies (position/inset) so
  // there's no conflict; `height` is intentionally omitted (managed
  // imperatively above and on scroll).
  const alignmentStyles: React.CSSProperties =
    alignItemWithTriggerActive && placement
      ? {
          position: 'fixed',
          transform: 'none',
          left: placement.left,
          top: placement.top ?? 'auto',
          bottom: placement.bottom ?? 'auto',
          marginTop: placement.marginTop,
          marginBottom: placement.marginBottom,
          maxHeight: 'none',
        }
      : {}

  return (
    <SelectPositionerContext.Provider value={contextValue}>
      <OverlayPositioner
        ref={mergedRef}
        side={alignItemWithTriggerActive ? undefined : sideProp}
        align={alignItemWithTriggerActive ? undefined : alignProp}
        sideOffset={alignItemWithTriggerActive ? 0 : sideOffset}
        disableAnchorTracking={alignItemWithTriggerActive || undefined}
        render={render as StateProps['render']}
        className={className as StateProps['className']}
        style={
          composeStyle(style, (resolvedStyle) => ({
            ...resolvedStyle,
            ...alignmentStyles,
            ...(shouldHide ? { visibility: 'hidden' } : {}),
          })) as StateProps['style']
        }
        {...(alignItemWithTriggerActive
          ? { 'data-side': 'none', 'data-align': alignProp }
          : {})}
        {...{ [SelectPositionerDataAttributes.slot]: '' }}
        {...rest}
      >
        {children}
      </OverlayPositioner>
    </SelectPositionerContext.Provider>
  )
})

/**
 * The positioner's props that are functions of its state. Its state's
 * `align` is Select's (`start`, `center` or `end`): it never asks its
 * popup layer's positioner for `list-start`.
 */
type StateProps = Pick<
  OverlayPositioner.Props,
  'render' | 'className' | 'style'
>

export namespace SelectPositioner {
  export type Props = SelectPositionerProps
  export type State = SelectPositionerState
}

// ============================================================================
// Helpers
// ============================================================================

function ownerWindow(node: Element): Window {
  return node.ownerDocument?.defaultView ?? window
}

function getMaxPopupHeight(popupStyles: CSSStyleDeclaration): number {
  const maxHeight = popupStyles.maxHeight || ''
  return maxHeight.endsWith('px')
    ? Number.parseFloat(maxHeight) || Number.POSITIVE_INFINITY
    : Number.POSITIVE_INFINITY
}

function isWebkit(win: Window): boolean {
  const nav = win.navigator
  if (!nav) {
    return false
  }
  return (
    /AppleWebKit/.test(nav.userAgent) &&
    !/Chrome|Chromium|Edg|OPR/.test(nav.userAgent)
  )
}

const TRANSFORM_STYLE_RESETS = [
  ['transform', 'none'],
  ['scale', '1'],
  ['translate', '0 0'],
] as const

/**
 * Temporarily clear transform-related styles on an element so geometry reads
 * aren't affected by an in-flight transform. Returns a restore function.
 */
function unsetTransformStyles(element: HTMLElement): () => void {
  const { style } = element
  const original: Record<string, string> = {}

  for (const [property, value] of TRANSFORM_STYLE_RESETS) {
    original[property] = style.getPropertyValue(property)
    style.setProperty(property, value, 'important')
  }

  return () => {
    for (const [property] of TRANSFORM_STYLE_RESETS) {
      const value = original[property]
      if (value) {
        style.setProperty(property, value)
      } else {
        style.removeProperty(property)
      }
    }
  }
}
