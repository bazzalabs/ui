import {
  type AutoUpdateOptions,
  autoUpdate,
  type ComputePositionConfig,
  type ComputePositionReturn,
  computePosition,
  type FloatingElement,
  type ReferenceElement,
} from '@floating-ui/dom'
import type { Clock, ClockHandle } from '../platform/clock.js'
import {
  type AnchorSource,
  createRectReader,
  type RectReader,
  referenceOf,
} from './anchor-source.js'
import {
  createPipeline,
  getAlignment,
  getSide,
  logicalSideOf,
  type PhysicalSide,
  PLACEMENT_CSS_VARS,
  type PlacementAlign,
  type PlacementBoundary,
  type PlacementCollisionAvoidance,
  type PlacementOffset,
  type PlacementPadding,
  type PlacementSide,
  paddingOf,
  physicalSideOf,
  type TransformOriginData,
} from './middleware.js'

// ============================================================================
// createPlacement (design §4.5, R12)
// ============================================================================
// Places a popup's positioner against an anchor, as Base UI 1.8.0's
// Positioner does (`./middleware.ts`), on `@floating-ui/dom`. It tracks the
// anchor only while open: Floating UI's `autoUpdate` (scroll, resize, layout
// shift), and for a rect anchor that asks for it, every frame of the clock
// it's given. Each pass reads, then writes the position, the variables and
// the transform origin in one go; what a member renders (the side and
// alignment as data attributes, the arrow) it reports as a snapshot.

/** How a popup is placed against its anchor. Base UI's Positioner's options. */
export interface PlacementOptions {
  /**
   * The side of the anchor to place the popup on.
   * @default 'bottom'
   */
  side?: PlacementSide | undefined
  /**
   * How to align the popup on its side. `list-start` aligns it `start`,
   * moved by `listStartOffset` (the member measures where its list starts),
   * on a horizontal side only.
   * @default 'center'
   */
  align?: PlacementAlign | 'list-start' | undefined
  /**
   * With `align: 'list-start'` on a horizontal side, the distance the
   * popup moves along its side so its list starts at the anchor; a number
   * `alignOffset` adds to it.
   * @default 0
   */
  listStartOffset?: number | undefined
  /** @default 0 */
  sideOffset?: PlacementOffset | undefined
  /** @default 0 */
  alignOffset?: PlacementOffset | undefined
  /** @default the clipping ancestors */
  collisionBoundary?: PlacementBoundary | undefined
  /** @default 5 */
  collisionPadding?: PlacementPadding | undefined
  /** @default `flip` the side, `flip` the alignment, fall back to `end` */
  collisionAvoidance?: PlacementCollisionAvoidance | undefined
  /**
   * Whether the popup stays in view when the anchor scrolls out of it.
   * @default false
   */
  sticky?: boolean | undefined
  /** @default 5 */
  arrowPadding?: number | undefined
  /** @default 'absolute' */
  positionMethod?: 'absolute' | 'fixed' | undefined
  /**
   * Whether the popup stays where it was placed when the anchor moves (no
   * scroll, resize, layout-shift or frame tracking).
   * @default false
   */
  disableAnchorTracking?: boolean | undefined
  /** @default 'ltr' */
  direction?: 'ltr' | 'rtl' | undefined
  /** The popup's arrow element, if it has one. Read on each pass. */
  getArrow?: (() => Element | null) | undefined
  /**
   * Who renders the popup's position (`position`, `left`, `top`,
   * `transform`, `will-change`, and `opacity` while it's unplaced): the
   * binding, from the snapshot's `position` (`report`), as Base UI's
   * Positioner renders its `floatingStyles` through React (so a consumer's
   * `style` wins, and the first render is already unplaced), or the
   * placement, written on the element (`write`). The CSS variables and the
   * transform origin are written on the element either way, as Base UI's
   * middleware writes them. Read as it's made.
   * @default 'report'
   */
  positionStyles?: 'write' | 'report' | undefined
}

/** Where the popup was placed: what a member shows as data attributes and the arrow. */
export interface PlacementSnapshot {
  /** Whether the popup has been placed since it opened. */
  positioned: boolean
  /** The side it's on (logical when a logical side was asked for). */
  side: PlacementSide
  /** Its alignment (`list-start` when that was asked for and applied). */
  align: PlacementAlign | 'list-start'
  /** The physical side it's on. */
  physicalSide: PhysicalSide
  /** Whether the anchor is hidden (`data-anchor-hidden`). */
  anchorHidden: boolean
  /** The arrow's position in the popup, and whether it's off-centre. */
  arrow: { x: number | undefined; y: number | undefined; uncentered: boolean }
  /**
   * Where the last pass placed it, rounded to device pixels as Base UI's
   * `floatingStyles` are, and whether it hints `will-change` (a dense
   * screen); `null` until a pass places it.
   */
  position: {
    strategy: 'absolute' | 'fixed'
    x: number
    y: number
    willChange: boolean
  } | null
}

/** The DOM a placement runs on: `@floating-ui/dom`'s, or a fake one in tests. */
export interface PlacementEnvironment {
  computePosition(
    reference: ReferenceElement,
    floating: FloatingElement,
    config: Partial<ComputePositionConfig>,
  ): Promise<ComputePositionReturn>
  autoUpdate(
    reference: ReferenceElement,
    floating: FloatingElement,
    update: () => void,
    options: AutoUpdateOptions,
  ): () => void
  devicePixelRatio(element: Element): number
  /** The element that stands for a missing arrow. */
  createFallbackArrow(floating: Element): Element
  /** Whether the platform has the observer `autoUpdate` needs. */
  supports(observer: 'ResizeObserver' | 'IntersectionObserver'): boolean
}

/** The browser's DOM, through `@floating-ui/dom`. */
export const domPlacementEnvironment: PlacementEnvironment = {
  computePosition,
  autoUpdate,
  devicePixelRatio: (element) =>
    element.ownerDocument.defaultView?.devicePixelRatio || 1,
  createFallbackArrow: (floating) =>
    floating.ownerDocument.createElement('div'),
  supports: (observer) => typeof globalThis[observer] !== 'undefined',
}

/** A popup's placement against its anchor. */
export interface PlacementController {
  /** Opens or closes it: it tracks the anchor and places the popup only while open. */
  setOpen(open: boolean): void
  /** Places it against another anchor. */
  setAnchor(anchor: AnchorSource): void
  /** Places it with other options. */
  setOptions(options: PlacementOptions): void
  /** Places it again now, while open. */
  update(): Promise<void>
  getSnapshot(): PlacementSnapshot
  /** Told when the snapshot changes. */
  subscribe(listener: () => void): () => void
  /**
   * Stops tracking (`autoUpdate`, the frame loop) and drops a pass in
   * flight and the subscribers. Every call after it does nothing.
   */
  dispose(): void
}

function isHorizontal(side: PlacementSide): boolean {
  return side !== 'top' && side !== 'bottom'
}

/**
 * Where the options ask to place the popup: what the snapshot says until a
 * pass has placed it, as Base UI's Positioner starts from the side and
 * alignment asked for.
 */
function requestedPlacement(
  options: PlacementOptions,
): Pick<PlacementSnapshot, 'side' | 'align' | 'physicalSide'> {
  const side = options.side ?? 'bottom'
  const align = options.align ?? 'center'
  return {
    side,
    align: align === 'list-start' && !isHorizontal(side) ? 'start' : align,
    physicalSide: physicalSideOf(side, options.direction === 'rtl'),
  }
}

/**
 * The snapshot of a popup not placed yet: where `options` ask to place it,
 * as Base UI's Positioner starts.
 */
export function unplacedSnapshot(options: PlacementOptions): PlacementSnapshot {
  return {
    positioned: false,
    ...requestedPlacement(options),
    anchorHidden: false,
    // No arrow data yet: off-centre, as Base UI's (no centre offset of 0)
    arrow: { x: undefined, y: undefined, uncentered: true },
    position: null,
  }
}

function sameSnapshot(a: PlacementSnapshot, b: PlacementSnapshot): boolean {
  return (
    a.positioned === b.positioned &&
    a.side === b.side &&
    a.align === b.align &&
    a.physicalSide === b.physicalSide &&
    a.anchorHidden === b.anchorHidden &&
    a.arrow.x === b.arrow.x &&
    a.arrow.y === b.arrow.y &&
    a.arrow.uncentered === b.arrow.uncentered &&
    a.position?.strategy === b.position?.strategy &&
    a.position?.x === b.position?.x &&
    a.position?.y === b.position?.y &&
    a.position?.willChange === b.position?.willChange
  )
}

/**
 * Places `element` (a popup's positioner) against `anchor`, as Base UI's
 * Positioner places it, from when it opens (`setOpen(true)`) until it
 * closes. `clock` runs a rect anchor's frame tracking.
 */
export function createPlacement(
  element: HTMLElement,
  initialAnchor: AnchorSource,
  initialOptions: PlacementOptions,
  clock: Clock,
  environment: PlacementEnvironment = domPlacementEnvironment,
): PlacementController {
  let anchor = initialAnchor
  let options = initialOptions
  let open = false
  let disposed = false
  let snapshot: PlacementSnapshot = unplacedSnapshot(initialOptions)
  // Each pass's number: a pass that finishes after a later one started, or
  // after the popup closed, writes nothing
  let pass = 0
  let rectReader: RectReader | null = null
  let reference: ReferenceElement | null = null
  let stopAutoUpdate: (() => void) | null = null
  let frame: ClockHandle | null = null
  const listeners = new Set<() => void>()

  const style = element.style
  const writesPosition = initialOptions.positionStyles === 'write'

  /**
   * Unplaced, as Base UI renders its positioner until a pass places it:
   * in view (`fixed` at the corner) and unseen; with `available`, its
   * available size at the viewport's.
   */
  const writeUnplaced = (available: boolean) => {
    // The binding renders them
    if (!writesPosition) return
    style.setProperty('position', 'fixed')
    style.setProperty('left', '0px')
    style.setProperty('top', '0px')
    style.removeProperty('transform')
    style.setProperty('opacity', '0')
    if (!available) return
    style.setProperty(PLACEMENT_CSS_VARS.availableWidth, '100vw')
    style.setProperty(PLACEMENT_CSS_VARS.availableHeight, '100vh')
  }
  // Closed as it's made (a popup kept mounted): unplaced
  writeUnplaced(true)

  const setSnapshot = (next: PlacementSnapshot) => {
    if (sameSnapshot(snapshot, next)) return
    snapshot = next
    for (const listener of listeners) listener()
  }

  const resetReference = () => {
    rectReader =
      anchor.type === 'rect' ? createRectReader(anchor.getRect) : null
    reference = referenceOf(anchor, rectReader)
  }
  resetReference()

  const update = async (): Promise<void> => {
    if (disposed || !open || !reference) return
    const current = ++pass
    const side = options.side ?? 'bottom'
    const rtl = options.direction === 'rtl'
    const listStart = options.align === 'list-start' && isHorizontal(side)
    const align: PlacementAlign =
      options.align === 'list-start' ? 'start' : (options.align ?? 'center')
    const alignOffset = options.alignOffset ?? 0
    const physicalSide = physicalSideOf(side, rtl)
    const placement =
      align === 'center' ? physicalSide : (`${physicalSide}-${align}` as const)
    const getArrow = options.getArrow ?? (() => null)

    const result = await environment.computePosition(reference, element, {
      placement,
      strategy: options.positionMethod ?? 'absolute',
      middleware: createPipeline({
        side,
        align,
        sideOffset: options.sideOffset ?? 0,
        alignOffset: listStart
          ? (options.listStartOffset ?? 0) +
            (typeof alignOffset === 'number' ? alignOffset : 0)
          : alignOffset,
        collisionBoundary: options.collisionBoundary,
        collisionPadding: paddingOf(options.collisionPadding ?? 5),
        sticky: options.sticky ?? false,
        arrowPadding: options.arrowPadding ?? 5,
        collisionAvoidance: options.collisionAvoidance ?? {},
        rtl,
        getArrow,
        createFallbackArrow: environment.createFallbackArrow,
        devicePixelRatio: environment.devicePixelRatio,
        isOpen: () => open && current === pass,
      }),
    })
    // Closing, a new pass, or `dispose()` moved `pass` on
    if (current !== pass) return

    // Written once the pass is done: the position, rounded to device pixels
    // as Base UI's (Floating UI's) `floatingStyles` are
    const dpr = environment.devicePixelRatio(element) || 1
    const round = (value: number) => Math.round(value * dpr) / dpr
    const position = {
      strategy: result.strategy,
      x: round(result.x),
      y: round(result.y),
      willChange: dpr >= 1.5,
    }
    if (writesPosition) {
      style.setProperty('position', position.strategy)
      style.setProperty('left', '0px')
      style.setProperty('top', '0px')
      style.setProperty(
        'transform',
        `translate(${position.x}px, ${position.y}px)`,
      )
      if (position.willChange) style.setProperty('will-change', 'transform')
      else style.removeProperty('will-change')
      style.removeProperty('opacity')
    }
    const origin = result.middlewareData.transformOrigin as
      | TransformOriginData
      | undefined
    if (origin) {
      style.setProperty(PLACEMENT_CSS_VARS.transformOrigin, origin.value)
    }

    const renderedSide = getSide(result.placement)
    const arrowData = result.middlewareData.arrow
    setSnapshot({
      positioned: true,
      side: logicalSideOf(side, renderedSide, rtl),
      align: listStart
        ? 'list-start'
        : (getAlignment(result.placement) ?? 'center'),
      physicalSide: renderedSide,
      anchorHidden: Boolean(result.middlewareData.hide?.referenceHidden),
      arrow: {
        x: arrowData?.x,
        y: arrowData?.y,
        uncentered: arrowData?.centerOffset !== 0,
      },
      position,
    })
  }

  const runUpdate = () => {
    void update()
  }

  const stopTracking = () => {
    stopAutoUpdate?.()
    stopAutoUpdate = null
    if (frame !== null) clock.cancelFrame(frame)
    frame = null
  }

  const startTracking = () => {
    if (!reference) return
    const tracking = !options.disableAnchorTracking
    // `autoUpdate` places the popup now, then again as the anchor or the
    // popup moves or resizes; frames are the clock's, not its own
    stopAutoUpdate = environment.autoUpdate(reference, element, runUpdate, {
      ancestorScroll: tracking,
      elementResize: tracking && environment.supports('ResizeObserver'),
      layoutShift: tracking && environment.supports('IntersectionObserver'),
      animationFrame: false,
    })
    if (tracking && anchor.type === 'rect' && anchor.track === 'frame') {
      const reader = rectReader
      const tick = () => {
        frame = clock.requestFrame(tick)
        if (reader?.read()) runUpdate()
      }
      frame = clock.requestFrame(tick)
    }
  }

  return {
    setOpen(next) {
      if (disposed || next === open) return
      open = next
      pass += 1
      if (!open) {
        stopTracking()
        // Unplaced again, its variables kept, as Base UI's (a popup kept
        // mounted shows it)
        writeUnplaced(false)
        setSnapshot({ ...snapshot, positioned: false, position: null })
        return
      }
      // Until it's placed: in view and unseen, with its available size at
      // the viewport's, as Base UI renders it
      writeUnplaced(true)
      startTracking()
    },
    setAnchor(next) {
      if (disposed) return
      anchor = next
      resetReference()
      if (!open) return
      stopTracking()
      startTracking()
    },
    setOptions(next) {
      if (disposed) return
      const trackingChanged =
        (next.disableAnchorTracking ?? false) !==
        (options.disableAnchorTracking ?? false)
      options = next
      // Until a pass places it, it's where the options ask
      if (!snapshot.positioned) {
        setSnapshot({ ...snapshot, ...requestedPlacement(next) })
      }
      if (!open) return
      if (trackingChanged) {
        stopTracking()
        startTracking()
      } else {
        runUpdate()
      }
    },
    update,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      if (disposed) return () => {}
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      open = false
      // A pass in flight writes nothing
      pass += 1
      stopTracking()
      listeners.clear()
    },
  }
}
