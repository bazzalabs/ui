import {
  type Boundary,
  detectOverflow,
  flip,
  limitShift,
  type Middleware,
  type MiddlewareState,
  offset,
  type Placement,
  shift,
  size,
} from '@floating-ui/dom'

// ============================================================================
// The placement pipeline (design §4.5)
// ============================================================================
// The arrow middleware, the transform origin and the hidden-anchor check are
// ported from Base UI 1.8.0 (`@base-ui/react`: `floating-ui-react/middleware/
// arrow`, a fork of Floating UI's `arrow`; `internals/useAnchorPositioning`;
// `utils/hideMiddleware`, after Floating UI's `hide`), under the MIT License:
//
//   Copyright (c) 2019 Material-UI SAS
//   Copyright (c) 2021-present Floating UI contributors
//
//   Permission is hereby granted, free of charge, to any person obtaining a
//   copy of this software and associated documentation files (the
//   "Software"), to deal in the Software without restriction, including
//   without limitation the rights to use, copy, modify, merge, publish,
//   distribute, sublicense, and/or sell copies of the Software, and to permit
//   persons to whom the Software is furnished to do so, subject to the
//   following conditions:
//
//   The above copyright notice and this permission notice shall be included
//   in all copies or substantial portions of the Software.
//
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
//   OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
//   MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN
//   NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
//   DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
//   OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
//   USE OR OTHER DEALINGS IN THE SOFTWARE.
//
// Floating UI's middleware, set up as Base UI 1.8.0's `useAnchorPositioning`
// sets it up, so a popup lands where Base UI's Positioner puts it: offset,
// flip and shift (in Base UI's order, with its bias to the preferred side),
// size (the available and anchor size variables), the arrow (Base UI's fork,
// with the arrow's offset parent the popup itself), the transform origin and
// whether the anchor is hidden. The pipeline only reads, but for `size`,
// which writes its variables while it runs, as Base UI's does: Floating UI
// measures the popup again after them, so a popup capped by
// `--available-height` is placed at its capped size. The rest it reports as
// data, which `createPlacement` writes once the pass is done.

/** The side of the anchor the popup is placed on. */
export type PlacementSide =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'inline-end'
  | 'inline-start'

/** How the popup is aligned to the anchor on its side. */
export type PlacementAlign = 'start' | 'center' | 'end'

/** A physical side. */
export type PhysicalSide = 'top' | 'right' | 'bottom' | 'left'

/** What an offset function gets: the side and alignment it was placed with, and both sizes. */
export interface PlacementOffsetData {
  side: PlacementSide
  align: PlacementAlign
  anchor: { width: number; height: number }
  positioner: { width: number; height: number }
}

/** An offset: a number of pixels, or one worked out from the placement. */
export type PlacementOffset = number | ((data: PlacementOffsetData) => number)

/** Padding from the collision boundary: one for every side, or per side. */
export type PlacementPadding = number | Partial<Record<PhysicalSide, number>>

/** What the popup avoids colliding with. */
export type PlacementBoundary =
  | 'clipping-ancestors'
  | Element
  | Element[]
  | { x: number; y: number; width: number; height: number }

/**
 * How the popup avoids colliding with the boundary: on its side, `flip` to
 * the other side, `shift` along it, or `none`; on its alignment, the same
 * (`flip` swaps `start` and `end`); and the side to try on the other axis
 * when neither side of its own fits.
 */
export type PlacementCollisionAvoidance =
  | {
      side?: 'flip' | 'none' | undefined
      align?: 'flip' | 'shift' | 'none' | undefined
      fallbackAxisSide?: 'start' | 'end' | 'none' | undefined
    }
  | {
      side?: 'shift' | 'none' | undefined
      align?: 'shift' | 'none' | undefined
      fallbackAxisSide?: 'start' | 'end' | 'none' | undefined
    }

/** The CSS variables the placement sets on the popup's positioner. */
export const PLACEMENT_CSS_VARS = {
  availableWidth: '--available-width',
  availableHeight: '--available-height',
  anchorWidth: '--anchor-width',
  anchorHeight: '--anchor-height',
  transformOrigin: '--transform-origin',
} as const

/** What a pipeline is set up from (the options, resolved). */
export interface PipelineConfig {
  side: PlacementSide
  align: PlacementAlign
  sideOffset: PlacementOffset
  alignOffset: PlacementOffset
  collisionBoundary: PlacementBoundary | undefined
  collisionPadding: Record<PhysicalSide, number>
  sticky: boolean
  arrowPadding: number
  collisionAvoidance: PlacementCollisionAvoidance
  rtl: boolean
  /** The popup's arrow, if it has one. */
  getArrow: () => Element | null
  /** Makes the element a missing arrow stands for. */
  createFallbackArrow: (floating: Element) => Element
  /** The device pixel ratio the anchor's size is snapped to. */
  devicePixelRatio: (floating: Element) => number
  /** Whether the popup is still open: `size` writes nothing once it isn't. */
  isOpen: () => boolean
}

/** What a pass reports besides the position: the popup's transform origin. */
export interface TransformOriginData {
  value: string
}

// ----------------------------------------------------------------------------
// Geometry
// ----------------------------------------------------------------------------

export function getSide(placement: Placement): PhysicalSide {
  return placement.split('-')[0] as PhysicalSide
}

export function getAlignment(
  placement: Placement,
): 'start' | 'end' | undefined {
  return placement.split('-')[1] as 'start' | 'end' | undefined
}

function getSideAxis(side: PhysicalSide): 'x' | 'y' {
  return side === 'top' || side === 'bottom' ? 'y' : 'x'
}

/** The physical side a side is, in a direction. */
export function physicalSideOf(
  side: PlacementSide,
  rtl: boolean,
): PhysicalSide {
  if (side === 'inline-end') return rtl ? 'left' : 'right'
  if (side === 'inline-start') return rtl ? 'right' : 'left'
  return side
}

/** The side a rendered physical side reports as, given the side asked for. */
export function logicalSideOf(
  asked: PlacementSide,
  rendered: PhysicalSide,
  rtl: boolean,
): PlacementSide {
  const logical = asked === 'inline-start' || asked === 'inline-end'
  if (rendered === 'right' && logical)
    return rtl ? 'inline-start' : 'inline-end'
  if (rendered === 'left' && logical) return rtl ? 'inline-end' : 'inline-start'
  return rendered
}

function offsetData(
  state: MiddlewareState,
  config: PipelineConfig,
): PlacementOffsetData {
  return {
    side: logicalSideOf(config.side, getSide(state.placement), config.rtl),
    align: getAlignment(state.placement) ?? 'center',
    anchor: {
      width: state.rects.reference.width,
      height: state.rects.reference.height,
    },
    positioner: {
      width: state.rects.floating.width,
      height: state.rects.floating.height,
    },
  }
}

function resolveOffset(
  value: PlacementOffset,
  state: MiddlewareState,
  config: PipelineConfig,
): number {
  return typeof value === 'function' ? value(offsetData(state, config)) : value
}

/** Padding, one number per side. */
export function paddingOf(
  padding: PlacementPadding,
): Record<PhysicalSide, number> {
  if (typeof padding === 'number') {
    return { top: padding, right: padding, bottom: padding, left: padding }
  }
  return {
    top: padding.top || 0,
    right: padding.right || 0,
    bottom: padding.bottom || 0,
    left: padding.left || 0,
  }
}

// ----------------------------------------------------------------------------
// Base UI's middleware of its own
// ----------------------------------------------------------------------------

/**
 * Base UI's fork of Floating UI's `arrow`, with the arrow's offset parent the
 * popup (`offsetParent: 'floating'`). Ported from `@base-ui/react` 1.8.0
 * (`floating-ui-react/middleware/arrow`; see the notice above).
 */
function arrowMiddleware(
  getOptions: (state: MiddlewareState) => {
    element: Element
    padding: number
  },
): Middleware {
  return {
    name: 'arrow',
    async fn(state) {
      const { x, y, placement, rects, platform, elements, middlewareData } =
        state
      const { element, padding } = getOptions(state)
      const paddingObject = paddingOf(padding)
      const coords = { x, y }
      // The alignment axis is the one across the side's
      const axis = getSideAxis(getSide(placement)) === 'y' ? 'x' : 'y'
      const length = axis === 'y' ? 'height' : 'width'
      const arrowDimensions = await platform.getDimensions(element)
      const isYAxis = axis === 'y'
      const minProp = isYAxis ? 'top' : 'left'
      const maxProp = isYAxis ? 'bottom' : 'right'
      const clientProp = isYAxis ? 'clientHeight' : 'clientWidth'
      const endDiff =
        rects.reference[length] +
        rects.reference[axis] -
        coords[axis] -
        rects.floating[length]
      const startDiff = coords[axis] - rects.reference[axis]
      const clientSize =
        (elements.floating as unknown as Record<string, number>)[clientProp] ||
        rects.floating[length]
      const centerToReference = endDiff / 2 - startDiff / 2
      // A padding too big to keep the arrow centred shrinks to keep it so
      const largestPossiblePadding =
        clientSize / 2 - arrowDimensions[length] / 2 - 1
      const minPadding = Math.min(
        paddingObject[minProp],
        largestPossiblePadding,
      )
      const maxPadding = Math.min(
        paddingObject[maxProp],
        largestPossiblePadding,
      )
      const min = minPadding
      const max = clientSize - arrowDimensions[length] - maxPadding
      const center =
        clientSize / 2 - arrowDimensions[length] / 2 + centerToReference
      const offsetValue = Math.max(min, Math.min(center, max))
      // An anchor too small for an aligned arrow's padding moves the popup
      // instead, once, so `shift()` still acts
      const shouldAddOffset =
        !middlewareData.arrow &&
        getAlignment(placement) != null &&
        center !== offsetValue &&
        rects.reference[length] / 2 -
          (center < min ? minPadding : maxPadding) -
          arrowDimensions[length] / 2 <
          0
      const alignmentOffset = shouldAddOffset
        ? center < min
          ? center - min
          : center - max
        : 0
      return {
        [axis]: coords[axis] + alignmentOffset,
        data: {
          [axis]: offsetValue,
          centerOffset: center - offsetValue - alignmentOffset,
          ...(shouldAddOffset && { alignmentOffset }),
        },
        reset: shouldAddOffset,
      }
    },
  }
}

/**
 * Whether the anchor is hidden: clipped from view, or measured as an empty
 * rect at the origin. Base UI's `hideMiddleware`.
 */
const hideMiddleware: Middleware = {
  name: 'hide',
  async fn(state) {
    const { width, height, x, y } = state.rects.reference
    const emptyAnchor = width === 0 && height === 0 && x === 0 && y === 0
    const overflow = await detectOverflow(state, {
      elementContext: 'reference',
    })
    const referenceHidden =
      overflow.top - height >= 0 ||
      overflow.right - width >= 0 ||
      overflow.bottom - height >= 0 ||
      overflow.left - width >= 0
    return { data: { referenceHidden: referenceHidden || emptyAnchor } }
  },
}

/**
 * The popup's transform origin, as Base UI works it out: an aligned popup
 * with no arrow grows from its aligned edge until a shift breaks its
 * alignment; anything else grows from its arrow (a real one or the
 * stand-in). Reported as data, not written.
 */
function transformOriginMiddleware(
  config: PipelineConfig,
  crossAxisShiftEnabled: boolean,
): Middleware {
  return {
    name: 'transformOrigin',
    async fn(state) {
      const { elements, middlewareData, placement, platform, rects, y } = state
      const renderedSide = getSide(placement)
      const renderedAlign = getAlignment(placement)
      const isVertical = getSideAxis(renderedSide) === 'y'
      const arrow = config.getArrow() as HTMLElement | null
      const sideOffset = resolveOffset(config.sideOffset, state, config)

      let crossOrigin: string
      if (
        !arrow &&
        renderedAlign &&
        Math.abs(
          isVertical
            ? middlewareData.shift?.x || 0
            : middlewareData.shift?.y || 0,
        ) <= 1
      ) {
        // The platform's direction, as Floating UI placed with it
        const rtl = (await platform.isRTL?.(elements.floating)) === true
        crossOrigin =
          (renderedAlign === 'start') === (isVertical && rtl) ? '100%' : '0%'
      } else {
        const arrowOffset = isVertical
          ? middlewareData.arrow?.x || 0
          : middlewareData.arrow?.y || 0
        const arrowSize = isVertical
          ? arrow?.clientWidth || 0
          : arrow?.clientHeight || 0
        crossOrigin = `${arrowOffset + arrowSize / 2}px`
      }

      // The side facing the anchor, or the anchor's centre when the popup
      // is shifted over it
      let sideOrigin =
        renderedSide === 'top' || renderedSide === 'left'
          ? `calc(100% + ${sideOffset}px)`
          : `${-sideOffset}px`
      if (
        crossAxisShiftEnabled &&
        isVertical &&
        Math.abs(middlewareData.shift?.y || 0) > sideOffset
      ) {
        sideOrigin = `${rects.reference.y + rects.reference.height / 2 - y}px`
      }
      const value = isVertical
        ? `${crossOrigin} ${sideOrigin}`
        : `${sideOrigin} ${crossOrigin}`
      return { data: { value } satisfies TransformOriginData }
    },
  }
}

// ----------------------------------------------------------------------------
// The pipeline
// ----------------------------------------------------------------------------

/** The bias to the preferred side `flip()` gets (Base UI's: 1px). */
const FLIP_BIAS = 1

/** Floating UI's middleware for a placement, in Base UI's order. */
export function createPipeline(config: PipelineConfig): Middleware[] {
  const {
    side,
    align,
    collisionPadding: padding,
    collisionBoundary,
    sticky,
    collisionAvoidance,
  } = config
  const avoidSide = collisionAvoidance.side || 'flip'
  const avoidAlign = collisionAvoidance.align || 'flip'
  const fallbackAxisSide = collisionAvoidance.fallbackAxisSide || 'end'

  const boundary: Boundary | undefined =
    collisionBoundary === 'clipping-ancestors'
      ? 'clippingAncestors'
      : collisionBoundary
  const common = { boundary, padding }

  const middleware: Array<Middleware | null> = [
    offset((state) => {
      const alignAxis = resolveOffset(config.alignOffset, state, config)
      return {
        mainAxis: resolveOffset(config.sideOffset, state, config),
        crossAxis: alignAxis,
        alignmentAxis: alignAxis,
      }
    }),
  ]

  const shiftDisabled = avoidAlign === 'none' && avoidSide !== 'shift'
  const crossAxisShiftEnabled =
    !shiftDisabled && (sticky || avoidSide === 'shift')

  const flipMiddleware =
    avoidSide === 'none'
      ? null
      : flip({
          ...common,
          // A bias to the side asked for (one pixel more padding on the side
          // it flips to), so a centred anchor doesn't flip; `size()`'s
          // smaller padding lets `flip()` win once the popup is capped
          padding: {
            top: padding.top + FLIP_BIAS + (side === 'bottom' ? FLIP_BIAS : 0),
            right:
              padding.right + FLIP_BIAS + (side === 'left' ? FLIP_BIAS : 0),
            bottom:
              padding.bottom + FLIP_BIAS + (side === 'top' ? FLIP_BIAS : 0),
            left: padding.left + FLIP_BIAS + (side === 'right' ? FLIP_BIAS : 0),
          },
          mainAxis: avoidSide === 'flip',
          crossAxis: avoidAlign === 'flip' ? 'alignment' : false,
          fallbackAxisSideDirection: fallbackAxisSide,
        })

  const shiftMiddleware = shiftDisabled
    ? null
    : shift({
        ...common,
        mainAxis: avoidAlign !== 'none',
        crossAxis: crossAxisShiftEnabled,
        limiter: sticky
          ? undefined
          : limitShift((state) => {
              const arrow = config.getArrow()
              if (!arrow) return {}
              const { width, height } = arrow.getBoundingClientRect()
              const sideAxis = getSideAxis(getSide(state.placement))
              const arrowSize = sideAxis === 'y' ? width : height
              const offsetAmount =
                sideAxis === 'y'
                  ? padding.left + padding.right
                  : padding.top + padding.bottom
              return { offset: arrowSize / 2 + offsetAmount / 2 }
            }),
      })

  // https://floating-ui.com/docs/flip#combining-with-shift
  if (avoidSide === 'shift' || avoidAlign === 'shift' || align === 'center') {
    middleware.push(shiftMiddleware, flipMiddleware)
  } else {
    middleware.push(flipMiddleware, shiftMiddleware)
  }

  middleware.push(
    size({
      ...common,
      apply({ elements, availableWidth, availableHeight, rects }) {
        if (!config.isOpen()) return
        const { style } = elements.floating
        style.setProperty(
          PLACEMENT_CSS_VARS.availableWidth,
          `${availableWidth}px`,
        )
        style.setProperty(
          PLACEMENT_CSS_VARS.availableHeight,
          `${availableHeight}px`,
        )
        // Snapped to device pixels, so the popup's width matches the anchor's
        const dpr = config.devicePixelRatio(elements.floating) || 1
        const { x, y, width, height } = rects.reference
        const anchorWidth =
          (Math.round((x + width) * dpr) - Math.round(x * dpr)) / dpr
        const anchorHeight =
          (Math.round((y + height) * dpr) - Math.round(y * dpr)) / dpr
        style.setProperty(PLACEMENT_CSS_VARS.anchorWidth, `${anchorWidth}px`)
        style.setProperty(PLACEMENT_CSS_VARS.anchorHeight, `${anchorHeight}px`)
      },
    }),
    arrowMiddleware((state) => {
      const arrow = config.getArrow()
      return {
        // The transform origin needs an arrow: a stand-in when there's none
        element: arrow ?? config.createFallbackArrow(state.elements.floating),
        // with no padding, which would move aligned popups on narrow anchors
        padding: arrow ? config.arrowPadding : 0,
      }
    }),
    transformOriginMiddleware(config, crossAxisShiftEnabled),
    hideMiddleware,
  )

  return middleware.filter((m): m is Middleware => m !== null)
}
