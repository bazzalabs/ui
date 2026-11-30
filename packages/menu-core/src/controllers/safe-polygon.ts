import type { Rect } from '../aim-guard/aim-guard.js'
import { type Clock, type ClockHandle, realClock } from '../platform/clock.js'
import type { Point } from './submenu.js'

// ============================================================================
// Base UI's `safePolygon` (floating-ui-react, Base UI 1.8.0), ported as it is
// (UI-699 decision 7): the area the pointer can cross from a hover-opened
// popup's trigger to its popup without closing it. Its rules and numbers are
// Base UI's; only the platform is behind its options (the clock, the rects,
// what the pointer is over), so it runs on a fake clock.
// ============================================================================

const CURSOR_SPEED_THRESHOLD = 0.1
const CURSOR_SPEED_THRESHOLD_SQUARED =
  CURSOR_SPEED_THRESHOLD * CURSOR_SPEED_THRESHOLD
const POLYGON_BUFFER = 0.5
/** How long the pointer may stay in the polygon without landing on either. */
const POLYGON_PAUSE_MS = 40

/** The side of its trigger the popup is placed on. */
export type PopupSide = 'top' | 'bottom' | 'left' | 'right'

/** A pointer move, or its leaving the trigger or the popup. */
export interface SafePolygonInput {
  readonly type: 'move' | 'leave'
  readonly point: Point
  /** What its target is in: the popup, the trigger, or neither. */
  readonly over: 'popup' | 'trigger' | null
  /** A leave whose `relatedTarget` is in the popup. */
  readonly intoPopup?: boolean
}

export interface SafePolygonOptions {
  /** Where the pointer left the trigger. */
  readonly origin: Point
  /** The side the popup is placed on; `null` (unplaced) does nothing. */
  readonly side: PopupSide | null
  /** The trigger's and the popup's rects now; `null` when one is gone. */
  readonly rects: () => { trigger: Rect; popup: Rect } | null
  /** Whether a popup nested in this one is open: nothing closes then. */
  readonly hasOpenChild: () => boolean
  /** The pointer left the safe area: close the popup. */
  readonly onClose: () => void
  readonly clock?: Clock
}

function hasIntersectingEdge(
  pointX: number,
  pointY: number,
  xi: number,
  yi: number,
  xj: number,
  yj: number,
): boolean {
  return (
    yi >= pointY !== yj >= pointY &&
    pointX <= ((xj - xi) * (pointY - yi)) / (yj - yi) + xi
  )
}

function isPointInQuadrilateral(
  pointX: number,
  pointY: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
): boolean {
  let inside = false
  if (hasIntersectingEdge(pointX, pointY, x1, y1, x2, y2)) inside = !inside
  if (hasIntersectingEdge(pointX, pointY, x2, y2, x3, y3)) inside = !inside
  if (hasIntersectingEdge(pointX, pointY, x3, y3, x4, y4)) inside = !inside
  if (hasIntersectingEdge(pointX, pointY, x4, y4, x1, y1)) inside = !inside
  return inside
}

function isInsideRect(pointX: number, pointY: number, rect: Rect): boolean {
  return (
    pointX >= rect.left &&
    pointX <= rect.left + rect.width &&
    pointY >= rect.top &&
    pointY <= rect.top + rect.height
  )
}

function isInsideAxisAlignedRect(
  pointX: number,
  pointY: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  return (
    pointX >= Math.min(x1, x2) &&
    pointX <= Math.max(x1, x2) &&
    pointY >= Math.min(y1, y2) &&
    pointY <= Math.max(y1, y2)
  )
}

/**
 * Whether `point` is in the polygon from where the pointer left the trigger
 * (`x`, `y`) to the popup's near edge, as Base UI draws it for `side`.
 */
export function isInSafePolygon(
  point: Point,
  origin: Point,
  side: PopupSide,
  trigger: Rect,
  popup: Rect,
): boolean {
  const { x, y } = origin
  const { x: clientX, y: clientY } = point
  const rect = popup
  const cursorLeaveFromRight = x > rect.right - rect.width / 2
  const cursorLeaveFromBottom = y > rect.bottom - rect.height / 2
  const isFloatingWider = rect.width > trigger.width
  const isFloatingTaller = rect.height > trigger.height
  switch (side) {
    case 'top':
    case 'bottom': {
      const cursorXOffset = isFloatingWider
        ? POLYGON_BUFFER / 2
        : POLYGON_BUFFER * 4
      const cursorPointOneX = isFloatingWider
        ? x + cursorXOffset
        : cursorLeaveFromRight
          ? x + cursorXOffset
          : x - cursorXOffset
      const cursorPointTwoX = isFloatingWider
        ? x - cursorXOffset
        : cursorLeaveFromRight
          ? x + cursorXOffset
          : x - cursorXOffset
      if (side === 'top') {
        const cursorPointY = y + POLYGON_BUFFER + 1
        const commonYLeft = cursorLeaveFromRight
          ? rect.bottom - POLYGON_BUFFER
          : isFloatingWider
            ? rect.bottom - POLYGON_BUFFER
            : rect.top
        const commonYRight = cursorLeaveFromRight
          ? isFloatingWider
            ? rect.bottom - POLYGON_BUFFER
            : rect.top
          : rect.bottom - POLYGON_BUFFER
        return isPointInQuadrilateral(
          clientX,
          clientY,
          cursorPointOneX,
          cursorPointY,
          cursorPointTwoX,
          cursorPointY,
          rect.left,
          commonYLeft,
          rect.right,
          commonYRight,
        )
      }
      const cursorPointY = y - POLYGON_BUFFER
      const commonYLeft = cursorLeaveFromRight
        ? rect.top + POLYGON_BUFFER
        : isFloatingWider
          ? rect.top + POLYGON_BUFFER
          : rect.bottom
      const commonYRight = cursorLeaveFromRight
        ? isFloatingWider
          ? rect.top + POLYGON_BUFFER
          : rect.bottom
        : rect.top + POLYGON_BUFFER
      return isPointInQuadrilateral(
        clientX,
        clientY,
        cursorPointOneX,
        cursorPointY,
        cursorPointTwoX,
        cursorPointY,
        rect.left,
        commonYLeft,
        rect.right,
        commonYRight,
      )
    }
    case 'left':
    case 'right': {
      const cursorYOffset = isFloatingTaller
        ? POLYGON_BUFFER / 2
        : POLYGON_BUFFER * 4
      const cursorPointOneY = isFloatingTaller
        ? y + cursorYOffset
        : cursorLeaveFromBottom
          ? y + cursorYOffset
          : y - cursorYOffset
      const cursorPointTwoY = isFloatingTaller
        ? y - cursorYOffset
        : cursorLeaveFromBottom
          ? y + cursorYOffset
          : y - cursorYOffset
      if (side === 'left') {
        const cursorPointX = x + POLYGON_BUFFER + 1
        const commonXTop = cursorLeaveFromBottom
          ? rect.right - POLYGON_BUFFER
          : isFloatingTaller
            ? rect.right - POLYGON_BUFFER
            : rect.left
        const commonXBottom = cursorLeaveFromBottom
          ? isFloatingTaller
            ? rect.right - POLYGON_BUFFER
            : rect.left
          : rect.right - POLYGON_BUFFER
        return isPointInQuadrilateral(
          clientX,
          clientY,
          commonXTop,
          rect.top,
          commonXBottom,
          rect.bottom,
          cursorPointX,
          cursorPointOneY,
          cursorPointX,
          cursorPointTwoY,
        )
      }
      const cursorPointX = x - POLYGON_BUFFER
      const commonXTop = cursorLeaveFromBottom
        ? rect.left + POLYGON_BUFFER
        : isFloatingTaller
          ? rect.left + POLYGON_BUFFER
          : rect.right
      const commonXBottom = cursorLeaveFromBottom
        ? isFloatingTaller
          ? rect.left + POLYGON_BUFFER
          : rect.right
        : rect.left + POLYGON_BUFFER
      return isPointInQuadrilateral(
        clientX,
        clientY,
        cursorPointX,
        cursorPointOneY,
        cursorPointX,
        cursorPointTwoY,
        commonXTop,
        rect.top,
        commonXBottom,
        rect.bottom,
      )
    }
  }
}

/**
 * The safe area from one pointer leave of the trigger: told of each pointer
 * move after it (and the popup's leave), it closes the popup once the
 * pointer leaves the area, stops in it, or rests in it without reaching the
 * popup, as Base UI's `safePolygon()` handler does.
 */
export class SafePolygon {
  readonly #options: SafePolygonOptions
  readonly #clock: Clock
  #timeout: ClockHandle | null = null
  #hasLanded = false
  #lastX: number | null = null
  #lastY: number | null = null
  #lastCursorTime: number

  constructor(options: SafePolygonOptions) {
    this.#options = options
    this.#clock = options.clock ?? realClock
    this.#lastCursorTime = this.#clock.now()
  }

  /** Stops its pending close. */
  dispose(): void {
    this.#clearTimeout()
  }

  #clearTimeout(): void {
    if (this.#timeout !== null) this.#clock.clearTimeout(this.#timeout)
    this.#timeout = null
  }

  #close(): void {
    this.#clearTimeout()
    this.#options.onClose()
  }

  #closeIfNoOpenChild(): void {
    if (!this.#options.hasOpenChild()) this.#close()
  }

  #isCursorMovingSlowly(nextX: number, nextY: number): boolean {
    const currentTime = this.#clock.now()
    const elapsedTime = currentTime - this.#lastCursorTime
    if (this.#lastX === null || this.#lastY === null || elapsedTime === 0) {
      this.#lastX = nextX
      this.#lastY = nextY
      this.#lastCursorTime = currentTime
      return false
    }
    const deltaX = nextX - this.#lastX
    const deltaY = nextY - this.#lastY
    const distanceSquared = deltaX * deltaX + deltaY * deltaY
    const thresholdSquared =
      elapsedTime * elapsedTime * CURSOR_SPEED_THRESHOLD_SQUARED
    this.#lastX = nextX
    this.#lastY = nextY
    this.#lastCursorTime = currentTime
    return distanceSquared < thresholdSquared
  }

  handle(input: SafePolygonInput): void {
    this.#clearTimeout()
    const { side, origin } = this.#options
    const rects = this.#options.rects()
    if (!rects || side == null) return
    const { x: clientX, y: clientY } = input.point
    const isLeave = input.type === 'leave'
    if (input.over === 'popup') {
      this.#hasLanded = true
      if (!isLeave) return
    }
    if (input.over === 'trigger') {
      this.#hasLanded = false
      if (!isLeave) {
        this.#hasLanded = true
        return
      }
    }
    // An overlapping popup mustn't open and close in a loop
    if (isLeave && input.intoPopup) return
    if (this.#options.hasOpenChild()) return

    const { trigger: refRect, popup: rect } = rects
    const { x, y } = origin
    const isFloatingWider = rect.width > refRect.width
    const isFloatingTaller = rect.height > refRect.height
    const left = (isFloatingWider ? refRect : rect).left
    const right = (isFloatingWider ? refRect : rect).right
    const top = (isFloatingTaller ? refRect : rect).top
    const bottom = (isFloatingTaller ? refRect : rect).bottom

    // Leaving from the side opposite the popup
    if (
      (side === 'top' && y >= refRect.bottom - 1) ||
      (side === 'bottom' && y <= refRect.top + 1) ||
      (side === 'left' && x >= refRect.right - 1) ||
      (side === 'right' && x <= refRect.left + 1)
    ) {
      this.#closeIfNoOpenChild()
      return
    }

    // The trough between the trigger and the popup keeps it open
    let isInsideTroughRect = false
    switch (side) {
      case 'top':
        isInsideTroughRect = isInsideAxisAlignedRect(
          clientX,
          clientY,
          left,
          refRect.top + 1,
          right,
          rect.bottom - 1,
        )
        break
      case 'bottom':
        isInsideTroughRect = isInsideAxisAlignedRect(
          clientX,
          clientY,
          left,
          rect.top + 1,
          right,
          refRect.bottom - 1,
        )
        break
      case 'left':
        isInsideTroughRect = isInsideAxisAlignedRect(
          clientX,
          clientY,
          rect.right - 1,
          bottom,
          refRect.left + 1,
          top,
        )
        break
      case 'right':
        isInsideTroughRect = isInsideAxisAlignedRect(
          clientX,
          clientY,
          refRect.right - 1,
          bottom,
          rect.left + 1,
          top,
        )
        break
    }
    if (isInsideTroughRect) return

    if (this.#hasLanded && !isInsideRect(clientX, clientY, refRect)) {
      this.#closeIfNoOpenChild()
      return
    }
    if (!isLeave && this.#isCursorMovingSlowly(clientX, clientY)) {
      this.#closeIfNoOpenChild()
      return
    }
    if (!isInSafePolygon(input.point, origin, side, refRect, rect)) {
      this.#closeIfNoOpenChild()
    } else if (!this.#hasLanded) {
      this.#timeout = this.#clock.setTimeout(() => {
        this.#timeout = null
        this.#closeIfNoOpenChild()
      }, POLYGON_PAUSE_MS)
    }
  }
}
