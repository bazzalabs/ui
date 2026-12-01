'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import {
  type AnchorSource,
  createPlacement,
  type PlacementAlign,
  type PlacementBoundary,
  type PlacementCollisionAvoidance,
  type PlacementController,
  type PlacementOffset,
  type PlacementOptions,
  type PlacementPadding,
  type PlacementSide,
  type PlacementSnapshot,
  type Rect,
  unplacedSnapshot,
  whenAnimationsFinish,
} from '@bazza-ui/menu-core'
import * as React from 'react'
import { useDirection } from '../../../utils/base-ui-direction.js'
import { useRender } from '../../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../utils/resolve-state-props.js'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../../utils/types.js'
import {
  domAnimations,
  type OverlayRootStore,
  useOverlayLayer,
  useOverlayRoot,
} from './overlay-root.js'

// ============================================================================
// Our own popover positioner and arrow (UI-771), as Base UI's
// `Popover.Positioner` and `Popover.Arrow`, placed by `createPlacement`
// (UI-697): what the positioner renders (its role, `hidden`, its state's
// data attributes, its transitions off as the popup enters, no pointer
// events as it exits), what it's placed against (the trigger, or an
// `anchor`), and the `trigger-change` transitions it skips. Unwired until
// the members switch (UI-774).
// ============================================================================

/**
 * A virtual element, as Base UI's `anchor` takes one: a rect it measures (a
 * `DOMRect`, or any object with its sides and size).
 */
export interface VirtualAnchor {
  getBoundingClientRect(): Rect
  contextElement?: Element | undefined
}

/**
 * What the popup is placed against, as Base UI's `anchor`: an element, a ref
 * to one, a virtual element, a function returning one (read as it mounts),
 * or one of the placement's own sources (a point, a rect it measures each
 * frame).
 */
export type OverlayAnchor =
  | Element
  | React.RefObject<Element | null>
  | VirtualAnchor
  | (() => Element | VirtualAnchor | null)
  | AnchorSource

/** How the positioner places its popup: Base UI's Positioner's props. */
export interface OverlayPlacementProps {
  /**
   * The element the popup is placed against. Left out, the trigger the
   * popup opened from.
   */
  anchor?: OverlayAnchor | null | undefined
  /**
   * The side of the anchor the popup is placed on. `inline-start` and
   * `inline-end` follow the text direction.
   * @default 'bottom'
   */
  side?: PlacementSide | undefined
  /**
   * How the popup is aligned on its side. `list-start` aligns it `start`,
   * moved by `listStartOffset`, on a horizontal side.
   * @default 'center'
   */
  align?: PlacementAlign | 'list-start' | undefined
  /**
   * With `align: 'list-start'`: how far it moves so its list starts at the
   * anchor (the menu measures it).
   * @default 0
   */
  listStartOffset?: number | undefined
  /**
   * The distance between the anchor and the popup, in pixels, or a
   * function of the placement that returns it.
   * @default 0
   */
  sideOffset?: PlacementOffset | undefined
  /**
   * How far the popup moves along its side from its alignment, in pixels,
   * or a function of the placement that returns it.
   * @default 0
   */
  alignOffset?: PlacementOffset | undefined
  /**
   * The area the popup is kept inside: its clipping ancestors, an element,
   * elements, or a rectangle.
   * @default 'clipping-ancestors'
   */
  collisionBoundary?: PlacementBoundary | undefined
  /**
   * The space kept between the popup and the edges of its boundary, in
   * pixels, for every side or each.
   * @default 5
   */
  collisionPadding?: PlacementPadding | undefined
  /**
   * What the popup does when it would overflow its boundary: flip to the
   * other side, shift along it, or neither.
   * @default flip the side, flip the alignment, fall back to `end`
   */
  collisionAvoidance?: PlacementCollisionAvoidance | undefined
  /**
   * Whether the popup stays in view as the anchor scrolls out of it.
   * @default false
   */
  sticky?: boolean | undefined
  /**
   * The least distance between the arrow and the popup's corners, in
   * pixels.
   * @default 5
   */
  arrowPadding?: number | undefined
  /**
   * The CSS `position` the popup is placed with.
   * @default 'absolute'
   */
  positionMethod?: 'absolute' | 'fixed' | undefined
  /**
   * Whether the popup stops following its anchor as it moves (a scroll, a
   * resize, a layout change).
   * @default false
   */
  disableAnchorTracking?: boolean | undefined
  /**
   * The text direction the logical sides follow. Left out, the
   * `DirectionProvider`'s.
   * @default 'ltr'
   */
  direction?: 'ltr' | 'rtl' | undefined
}

/** The placement props, once: what `pickPlacementProps` takes out. */
const PLACEMENT_KEYS = [
  'anchor',
  'side',
  'align',
  'listStartOffset',
  'sideOffset',
  'alignOffset',
  'collisionBoundary',
  'collisionPadding',
  'collisionAvoidance',
  'sticky',
  'arrowPadding',
  'positionMethod',
  'disableAnchorTracking',
  'direction',
] as const satisfies ReadonlyArray<keyof OverlayPlacementProps>

/**
 * Splits a positioner's props into its placement's (`OverlayPlacementProps`)
 * and the rest, which go on its element.
 */
export function pickPlacementProps<Props extends OverlayPlacementProps>(
  props: Props,
): [OverlayPlacementProps, Omit<Props, keyof OverlayPlacementProps>] {
  const placement: Record<string, unknown> = {}
  const rest: Record<string, unknown> = { ...(props as object) }
  for (const key of PLACEMENT_KEYS) {
    placement[key] = (props as OverlayPlacementProps)[key]
    delete rest[key]
  }
  return [
    placement as OverlayPlacementProps,
    rest as Omit<Props, keyof OverlayPlacementProps>,
  ]
}

/** What the arrow reads of its positioner. */
interface OverlayPositionerContextValue {
  readonly side: PlacementSnapshot['side']
  readonly align: PlacementSnapshot['align']
  readonly arrow: PlacementSnapshot['arrow']
  readonly setArrowElement: (element: HTMLElement | null) => void
}

const OverlayPositionerContext =
  /* @__PURE__ */ React.createContext<OverlayPositionerContextValue | null>(
    null,
  )

if (process.env.NODE_ENV !== 'production') {
  OverlayPositionerContext.displayName = 'OverlayPositionerContext'
}

/** The positioner an arrow renders in. */
function useOverlayPositioner(): OverlayPositionerContextValue {
  const context = React.useContext(OverlayPositionerContext)
  if (!context) {
    throw new Error('A popover arrow must be used within its positioner')
  }
  return context
}

/** Where the positioner a popup renders in placed it: its side, its alignment. */
export function useOverlayPlacement(): Pick<
  OverlayPositionerContextValue,
  'side' | 'align'
> {
  const context = React.useContext(OverlayPositionerContext)
  if (!context) {
    throw new Error('A popover popup must be used within its positioner')
  }
  return context
}

/** An anchor, its ref and function forms aside: what's read of them. */
type ResolvedAnchor = Element | VirtualAnchor | AnchorSource

/** The placement source `anchor` stands for, `null` while it has none. */
function anchorSourceOf(anchor: ResolvedAnchor | null): AnchorSource | null {
  if (!anchor) return null
  // An element first: a button's or an input's `type` isn't a source's
  if ('nodeType' in anchor) return { type: 'element', element: anchor }
  if ('type' in anchor && typeof anchor.type === 'string') {
    return anchor as AnchorSource
  }
  const virtual = anchor as VirtualAnchor
  return {
    type: 'rect',
    getRect: () => virtual.getBoundingClientRect(),
    contextElement: virtual.contextElement,
    track: 'resize',
  }
}

/** What `anchor` is now: a function called, a ref read. */
function readAnchor(
  anchor: OverlayAnchor | null | undefined,
): ResolvedAnchor | null {
  const value = typeof anchor === 'function' ? anchor() : anchor
  if (!value) return null
  if (!('nodeType' in value) && 'current' in value) return value.current
  return value
}

const isRef = (
  anchor: OverlayAnchor | null | undefined,
): anchor is React.RefObject<Element | null> =>
  !!anchor &&
  typeof anchor === 'object' &&
  !('nodeType' in anchor) &&
  'current' in anchor

/**
 * The placement's options, the same object while the props' values are the
 * same, as Base UI's middleware is: an inline object stands for its fields
 * (the collision avoidance's, the padding's sides), and an offset function
 * is read through a ref (a new one each render doesn't place it again).
 */
function usePlacementOptions(
  props: OverlayPlacementProps,
  getArrow: () => Element | null,
): PlacementOptions {
  const {
    side,
    align,
    listStartOffset,
    sideOffset,
    alignOffset,
    collisionBoundary,
    collisionPadding,
    collisionAvoidance,
    sticky,
    arrowPadding,
    positionMethod,
    disableAnchorTracking,
    direction,
  } = props
  const offsets = React.useRef({ sideOffset, alignOffset })
  offsets.current = { sideOffset, alignOffset }
  const sideOffsetDep =
    typeof sideOffset === 'function' ? 'function' : sideOffset
  const alignOffsetDep =
    typeof alignOffset === 'function' ? 'function' : alignOffset
  const padding =
    typeof collisionPadding === 'object' ? collisionPadding : undefined
  const paddingDep = padding ? undefined : collisionPadding
  const { top, right, bottom, left } = padding ?? {}
  const avoidanceSide = collisionAvoidance?.side
  const avoidanceAlign = collisionAvoidance?.align
  const avoidanceFallback = collisionAvoidance?.fallbackAxisSide
  const hasAvoidance = collisionAvoidance !== undefined
  const hasPadding = padding !== undefined
  // biome-ignore lint/correctness/useExhaustiveDependencies: the options stand for these values, an object or a function prop for its fields or its ref
  return React.useMemo<PlacementOptions>(() => {
    const offset = (key: 'sideOffset' | 'alignOffset') => {
      const value = offsets.current[key]
      return typeof value === 'function'
        ? (data: Parameters<typeof value>[0]) => {
            const latest = offsets.current[key]
            return typeof latest === 'function' ? latest(data) : (latest ?? 0)
          }
        : value
    }
    return {
      side,
      align,
      listStartOffset,
      sideOffset: offset('sideOffset'),
      alignOffset: offset('alignOffset'),
      collisionBoundary,
      collisionPadding: padding ? { top, right, bottom, left } : paddingDep,
      collisionAvoidance: hasAvoidance
        ? ({
            side: avoidanceSide,
            align: avoidanceAlign,
            fallbackAxisSide: avoidanceFallback,
          } as PlacementCollisionAvoidance)
        : undefined,
      sticky,
      arrowPadding,
      positionMethod,
      disableAnchorTracking,
      direction,
      getArrow,
    }
  }, [
    side,
    align,
    listStartOffset,
    sideOffsetDep,
    alignOffsetDep,
    collisionBoundary,
    paddingDep,
    hasPadding,
    top,
    right,
    bottom,
    left,
    hasAvoidance,
    avoidanceSide,
    avoidanceAlign,
    avoidanceFallback,
    sticky,
    arrowPadding,
    positionMethod,
    disableAnchorTracking,
    direction,
    getArrow,
  ])
}

/**
 * Places `element` (a popup's positioner) by `createPlacement` while its
 * root is mounted (open, and as it exits), against `anchor` (left out, its
 * root's trigger), with `props`' options; returns where it's placed, its
 * position for the positioner to render (the snapshot's `position`). It
 * makes the placement once the element and an anchor are there, and drops
 * it as the element goes. An `anchor` is read as Base UI reads it, only
 * while mounted: as the popup mounts, or the anchor changes (a function's
 * result once a mount), a ref's again after its parent's effects.
 */
export function usePlacement(
  store: OverlayRootStore,
  element: HTMLElement | null,
  props: OverlayPlacementProps,
  getArrow: () => Element | null,
): PlacementSnapshot {
  const mounted = store.useState('mounted')
  const triggerElement = store.useState('triggerElement')
  const options = usePlacementOptions(props, getArrow)

  const anchorProp = props.anchor
  const anchorDep = typeof anchorProp === 'function' ? 'function' : anchorProp
  const latestAnchor = React.useRef(anchorProp)
  latestAnchor.current = anchorProp
  const [anchorInput, setAnchorInput] = React.useState<ResolvedAnchor | null>(
    null,
  )
  const readInto = React.useCallback(() => {
    const given = latestAnchor.current
    const next = given === undefined ? triggerElement : readAnchor(given)
    setAnchorInput((current) => (current === next ? current : next))
  }, [triggerElement])
  // Read as Base UI reads it: while mounted, as it mounts and as the anchor
  // changes (a function's identity aside); never while closed, so a closed
  // popup kept mounted calls no `anchor` function
  useIsoLayoutEffect(() => {
    if (mounted) readInto()
  }, [mounted, anchorDep, readInto])
  // A ref a parent sets is set by its effects
  // biome-ignore lint/correctness/useExhaustiveDependencies: as the layout read
  React.useEffect(() => {
    if (mounted && isRef(latestAnchor.current)) readInto()
  }, [mounted, anchorDep, readInto])
  const anchor = React.useMemo(() => anchorSourceOf(anchorInput), [anchorInput])

  const [controller, setController] =
    React.useState<PlacementController | null>(null)
  const latest = React.useRef({ anchor, options })
  latest.current = { anchor, options }
  const hasAnchor = anchor !== null
  useIsoLayoutEffect(() => {
    const initial = latest.current.anchor
    if (!element || !initial) return undefined
    const placement = createPlacement(
      element,
      initial,
      latest.current.options,
      store.context.clock,
    )
    setController(placement)
    return () => {
      placement.dispose()
      setController(null)
    }
  }, [element, hasAnchor, store])

  useIsoLayoutEffect(() => {
    controller?.setOptions(options)
  }, [controller, options])
  useIsoLayoutEffect(() => {
    if (anchor) controller?.setAnchor(anchor)
  }, [controller, anchor])
  useIsoLayoutEffect(() => {
    controller?.setOpen(mounted)
  }, [controller, mounted])

  const subscribe = React.useCallback(
    (listener: () => void) => controller?.subscribe(listener) ?? (() => {}),
    [controller],
  )
  const unplaced = React.useMemo(() => unplacedSnapshot(options), [options])
  return React.useSyncExternalStore(
    subscribe,
    () => controller?.getSnapshot() ?? unplaced,
    () => unplaced,
  )
}

/**
 * As Base UI's positioner, when the trigger the popup opened from changes
 * while it's mounted: no transitions skipped while the positioner animates
 * to the new one, then `trigger-change`.
 */
function useTriggerChangeInstant(store: OverlayRootStore): void {
  const triggerElement = store.useState('triggerElement')
  const previous = React.useRef<Element | null>(null)
  useIsoLayoutEffect(() => {
    const before = previous.current
    if (triggerElement) previous.current = triggerElement
    if (!before || !triggerElement || before === triggerElement) {
      return undefined
    }
    store.set('instant', undefined)
    const positioner = store.state.positionerElement
    if (!positioner) return undefined
    return whenAnimationsFinish(
      domAnimations,
      store.context.clock,
      positioner,
      { afterStartingStyle: false },
      () => store.set('instant', 'trigger-change'),
    )
  }, [triggerElement, store])
}

export type OverlayPositionerState = {
  open: boolean
  side: PlacementSide
  align: PlacementAlign | 'list-start'
  anchorHidden: boolean
  instant: string | undefined
}

export interface OverlayPositionerProps
  extends WithPreventableBaseHandlers<
      ComponentProps<'div', OverlayPositioner.State>
    >,
    OverlayPlacementProps {}

const positionerStateAttributes = {
  open: (value: unknown): Record<string, string> =>
    value ? { 'data-open': '' } : { 'data-closed': '' },
  anchorHidden: (value: unknown): Record<string, string> | null =>
    value ? { 'data-anchor-hidden': '' } : null,
}

/**
 * Places its popup, as Base UI's popover positioner: a `presentation`
 * `<div>`, `hidden` while its root isn't mounted (kept mounted), with
 * `data-open` or `data-closed`, `data-side`, `data-align`,
 * `data-anchor-hidden` and `data-instant`; its transitions off while the
 * popup enters, and no pointer events as it exits. It renders its position
 * (`positionStyleOf`) before the consumer's `style`, which wins; its CSS
 * variables and its transform origin are the placement's, written on it
 * (`createPlacement`). Its element is its root's (`positionerElement`),
 * for the layer's measures.
 */
export const OverlayPositioner = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayPositioner.Props
>(function OverlayPositioner(props, forwardedRef) {
  const [picked, elementProps] = pickPlacementProps(props)
  // Base UI's positioner reads its direction from its `DirectionProvider`;
  // the prop wins
  const contextDirection = useDirection()
  const placementProps = {
    ...picked,
    direction: picked.direction ?? contextDirection,
  }
  const { render, className, style, children, ...rest } = elementProps
  const store = useOverlayRoot()
  const open = store.useState('open')
  const mounted = store.useState('mounted')
  const transitionStatus = store.useState('transitionStatus')
  const instant = store.useState('instant')
  const [element, setElement] = React.useState<HTMLDivElement | null>(null)
  const arrowRef = React.useRef<HTMLElement | null>(null)
  const getArrow = React.useCallback(() => arrowRef.current, [])
  const placement = usePlacement(store, element, placementProps, getArrow)
  // The physical side it placed the popup on, for the hover's safe polygon
  // (Base UI's reads its placement's)
  const { physicalSide } = placement
  useIsoLayoutEffect(() => {
    store.context.placedSide = physicalSide
    return () => {
      store.context.placedSide = null
    }
  }, [store, physicalSide])
  const { backdropProps } = useOverlayLayer()
  useTriggerChangeInstant(store)

  const setArrowElement = React.useCallback((arrow: HTMLElement | null) => {
    arrowRef.current = arrow
  }, [])
  // What the arrow reads, so a pass that only moves the popup doesn't
  // render it
  const { side, align } = placement
  const { x: arrowX, y: arrowY, uncentered } = placement.arrow
  const context = React.useMemo<OverlayPositionerContextValue>(
    () => ({
      side,
      align,
      arrow: { x: arrowX, y: arrowY, uncentered },
      setArrowElement,
    }),
    [side, align, arrowX, arrowY, uncentered, setArrowElement],
  )
  const position = placement.positioned ? placement.position : null

  const state: OverlayPositionerState = {
    open,
    side: placement.side,
    align: placement.align,
    anchorHidden: placement.anchorHidden,
    instant,
  }
  const positioner = useRender({
    render,
    ref: [forwardedRef, setElement, store.setPositionerElement],
    state,
    stateAttributesMapping: positionerStateAttributes,
    props: {
      role: 'presentation',
      hidden: !mounted,
      // oxlint-disable-next-line bazza/resolve-state-props -- `rest` is what `pickPlacementProps` left, with `className` and `style` destructured out above
      ...rest,
      className: resolveClassName(className, state),
      // Its position, as Base UI's `floatingStyles`: unplaced (`fixed` at
      // the corner, unseen) until a pass places it, so an `autoFocus`
      // inside scrolls nothing, then the pass's; the consumer's `style`
      // after it, which wins. The available size is seeded at the
      // viewport's, unchanging, so React never rewrites what the
      // placement's `size()` writes on the element
      style: {
        position: position?.strategy ?? 'fixed',
        left: 0,
        top: 0,
        transform: position
          ? `translate(${position.x}px, ${position.y}px)`
          : undefined,
        willChange: position?.willChange ? 'transform' : undefined,
        opacity: position ? undefined : 0,
        '--available-width': '100vw',
        '--available-height': '100vh',
        pointerEvents: open ? undefined : 'none',
        transition: transitionStatus === 'starting' ? 'none' : undefined,
        ...resolveStyle(style, state),
      } as React.CSSProperties,
      children,
    },
    defaultTagName: 'div',
  })
  // The internal backdrop of a modal popup, before it, as Base UI's
  // positioner renders it: while the layer keeps it (its popup exiting
  // too). Its context goes around the element, as Base UI's positioner
  // provides its own: a `render` function that renders children of its own
  // keeps it
  return (
    <OverlayPositionerContext.Provider value={context}>
      {backdropProps && <div {...backdropProps} />}
      {positioner}
    </OverlayPositionerContext.Provider>
  )
})

export namespace OverlayPositioner {
  export type State = OverlayPositionerState
  export interface Props extends OverlayPositionerProps {}
}

export type OverlayArrowState = {
  open: boolean
  side: PlacementSide
  align: PlacementAlign | 'list-start'
  uncentered: boolean
}

export interface OverlayArrowProps
  extends WithPreventableBaseHandlers<
    ComponentProps<'div', OverlayArrow.State>
  > {}

const arrowStateAttributes = {
  open: (value: unknown): Record<string, string> =>
    value ? { 'data-open': '' } : { 'data-closed': '' },
}

/**
 * Points its popup at the anchor, as Base UI's popover arrow: a hidden
 * `<div>` placed where the placement puts it (`top`, `left`), with
 * `data-open` or `data-closed`, `data-side`, `data-align` and
 * `data-uncentered`. Rendered inside the positioner.
 */
export const OverlayArrow = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayArrow.Props
>(function OverlayArrow(props, forwardedRef) {
  const { render, className, style, ...rest } = props
  const store = useOverlayRoot()
  const open = store.useState('open')
  const { side, align, arrow, setArrowElement } = useOverlayPositioner()
  const state: OverlayArrowState = {
    open,
    side,
    align,
    uncentered: arrow.uncentered,
  }
  return useRender({
    render,
    ref: [forwardedRef, setArrowElement],
    state,
    stateAttributesMapping: arrowStateAttributes,
    props: {
      'aria-hidden': true,
      ...rest,
      className: resolveClassName(className, state),
      style: {
        position: 'absolute',
        top: arrow.y,
        left: arrow.x,
        ...resolveStyle(style, state),
      },
    },
    defaultTagName: 'div',
  })
})

export namespace OverlayArrow {
  export type State = OverlayArrowState
  export interface Props extends OverlayArrowProps {}
}
