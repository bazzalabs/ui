import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover } from '@base-ui/react/popover'
import {
  type AnchorSource,
  createPlacement,
  type PlacementController,
  type PlacementOptions,
  type PlacementSnapshot,
  realClock,
} from '@bazza-ui/menu-core'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { afterEach, describe, expect, it } from 'vitest'

// ============================================================================
// Our placement against Base UI's Positioner (UI-763)
// ============================================================================
// Each case renders the same scene twice, one after the other: once placed
// by Base UI 1.8.0's `Popover.Positioner`, once by `createPlacement` (on
// `@floating-ui/dom`, through `domPlacementEnvironment`), against an
// identical anchor, popup and arrow. Both must land in the same place, with
// the same CSS variables, data attributes and arrow, so UI-699 can move the
// members onto our placement without them moving, and a Base UI or Floating
// UI upgrade that changes either shows up here.

interface Box {
  left: number
  top: number
  width: number
  height: number
}

type AnchorKind = 'element' | 'point' | 'touch' | 'caret'

interface Scene {
  /** The anchor's box (in the viewport, or in `scroller` when there's one). */
  anchor: Box
  anchorKind?: AnchorKind
  /** The popup's size. */
  popup?: { width: number; height: number }
  /** Caps the popup at `--available-height`, with taller content. */
  capped?: boolean
  arrow?: boolean
  /** An element the popup avoids instead of the viewport. */
  boundary?: Box
  /**
   * A scrolling (`overflow: auto`) container the anchor sits in, scrolled by
   * `scrollBy` once placed.
   */
  scroller?: { box: Box; scrollBy?: number }
  /** Renders the popup inside `scroller`, which then clips it. */
  popupInScroller?: boolean
  /** The anchor element's size once placed. */
  resize?: { width: number; height: number }
  rtl?: boolean
}

interface Case {
  scene: Scene
  /** The options both get (with the boundary element, when the scene has one). */
  options: (boundary: Element | null) => PlacementOptions
  /** Ours, when they aren't the same options (`list-start`). */
  ours?: (boundary: Element | null) => PlacementOptions
  /** What ours reports differently, on purpose. */
  oursDiffer?: Partial<Outcome>
  /** Moves the caret after the first placement. */
  moveCaret?: { left: number; top: number }
  /**
   * With a scroll, a caret move or the anchor resized: whether the popup
   * follows it (so the second placement is a real one).
   */
  follows?: boolean
  /**
   * What Base UI's first placement must show for the case to test what it
   * says (the side a flip lands on, a hidden anchor).
   */
  premise?: Partial<Outcome>
}

interface Outcome {
  transform: string
  position: string
  availableWidth: string
  availableHeight: string
  anchorWidth: string
  anchorHeight: string
  transformOrigin: string
  side: string | null
  align: string | null
  anchorHidden: boolean
  arrow: { left: string; top: string; uncentered: boolean } | null
}

/**
 * The position our positioner renders from a placement's snapshot (Base
 * UI's `floatingStyles`): unplaced, `fixed` at the corner and unseen, until
 * a pass places it; the available size seeded at the viewport's.
 */
function renderPosition(
  element: HTMLElement,
  position: PlacementSnapshot['position'],
) {
  const { style } = element
  style.position = position?.strategy ?? 'fixed'
  style.left = '0px'
  style.top = '0px'
  style.transform = position
    ? `translate(${position.x}px, ${position.y}px)`
    : ''
  style.willChange = position?.willChange ? 'transform' : ''
  style.opacity = position ? '' : '0'
  if (!style.getPropertyValue('--available-width')) {
    style.setProperty('--available-width', '100vw')
    style.setProperty('--available-height', '100vh')
  }
}

const POPUP = { width: 200, height: 100 }
const ARROW = { width: 10, height: 10 }

// ----------------------------------------------------------------------------
// The scene, as both sides render it
// ----------------------------------------------------------------------------

const fixed = (box: Box): React.CSSProperties => ({
  position: 'fixed',
  left: box.left,
  top: box.top,
  width: box.width,
  height: box.height,
  margin: 0,
  padding: 0,
  border: 0,
  boxSizing: 'border-box',
})

/** The anchor, the scroller around it and the boundary: the same for both. */
function Stage(props: {
  scene: Scene
  anchorRef: React.Ref<HTMLDivElement>
  scrollerRef: React.Ref<HTMLDivElement>
  boundaryRef: React.Ref<HTMLDivElement>
  /** The popup, when the scene renders it inside the scroller. */
  inScroller?: React.ReactNode
}) {
  const { scene } = props
  const anchor = (
    <div
      ref={props.anchorRef}
      style={
        scene.scroller
          ? { ...fixed(scene.anchor), position: 'absolute' }
          : fixed(scene.anchor)
      }
    />
  )
  return (
    <>
      {scene.boundary && (
        <div ref={props.boundaryRef} style={fixed(scene.boundary)} />
      )}
      {scene.scroller ? (
        <div
          ref={props.scrollerRef}
          style={{ ...fixed(scene.scroller.box), overflow: 'auto' }}
        >
          <div style={{ position: 'relative', height: 2000 }}>{anchor}</div>
          {props.inScroller}
        </div>
      ) : (
        anchor
      )}
    </>
  )
}

/** The popup's content: the same for both. */
function PopupContent(props: { scene: Scene; arrow: React.ReactNode }) {
  const size = props.scene.popup ?? POPUP
  return (
    <div
      style={{
        position: 'relative',
        width: size.width,
        height: props.scene.capped ? undefined : size.height,
        maxHeight: props.scene.capped ? 'var(--available-height)' : undefined,
        overflow: props.scene.capped ? 'auto' : undefined,
      }}
    >
      {props.scene.capped && <div style={{ height: 2000 }} />}
      {props.arrow}
    </div>
  )
}

/** A rect anchor's rect, which a test moves. */
function caretSource(box: Box) {
  let current = box
  return {
    getRect: () =>
      DOMRect.fromRect({
        x: current.left,
        y: current.top,
        width: current.width,
        height: current.height,
      }),
    move(to: { left: number; top: number }) {
      current = { ...current, ...to }
    },
  }
}

// ----------------------------------------------------------------------------
// Reading the outcome
// ----------------------------------------------------------------------------

function read(
  positioner: HTMLElement,
  data: { side: string | null; align: string | null; anchorHidden: boolean },
  arrow: { left: string; top: string; uncentered: boolean } | null,
): Outcome {
  const { style } = positioner
  return {
    transform: style.transform,
    position: style.position,
    availableWidth: style.getPropertyValue('--available-width'),
    availableHeight: style.getPropertyValue('--available-height'),
    anchorWidth: style.getPropertyValue('--anchor-width'),
    anchorHeight: style.getPropertyValue('--anchor-height'),
    transformOrigin: style.getPropertyValue('--transform-origin'),
    ...data,
    arrow,
  }
}

/** Resizes the anchor element (resize tracking places the popup again). */
function resize(
  anchor: HTMLElement | null,
  size: { width: number; height: number },
) {
  if (!anchor) return
  anchor.style.width = `${size.width}px`
  anchor.style.height = `${size.height}px`
}

const nextFrame = () =>
  act(
    () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
  )

/**
 * Waits until `measure` reads placed and stays the same for a few frames
 * (Floating UI places asynchronously, and `autoUpdate` may place again).
 */
async function settled(measure: () => Outcome | null): Promise<Outcome> {
  let last = ''
  let stable = 0
  for (let frame = 0; frame < 120; frame++) {
    await nextFrame()
    const outcome = measure()
    const now = JSON.stringify(outcome)
    if (outcome && now === last) {
      stable += 1
      if (stable >= 3) return outcome
    } else {
      stable = 0
    }
    last = now
  }
  throw new Error(`Never settled: ${last}`)
}

// ----------------------------------------------------------------------------
// Each side
// ----------------------------------------------------------------------------

function virtualAnchor(rect: () => DOMRect, contextElement?: Element) {
  return { getBoundingClientRect: rect, contextElement }
}

function pointRect(box: Box, size: number) {
  return () =>
    DOMRect.fromRect({ x: box.left, y: box.top, width: size, height: size })
}

async function placeWithBaseUI(testCase: Case): Promise<Outcome[]> {
  const { scene } = testCase
  const anchorRef = React.createRef<HTMLDivElement>()
  const scrollerRef = React.createRef<HTMLDivElement>()
  const boundaryRef = React.createRef<HTMLDivElement>()
  const positionerRef = React.createRef<HTMLDivElement>()
  const arrowRef = React.createRef<HTMLDivElement>()
  const caret = caretSource(scene.anchor)

  function Scene(props: { anchor: unknown }) {
    const [boundary, setBoundary] = React.useState<Element | null>(null)
    React.useLayoutEffect(() => setBoundary(boundaryRef.current), [])
    const ready = !scene.boundary || boundary
    const popover = (
      <Popover.Root open modal={false}>
        <Popover.Portal
          container={scene.popupInScroller ? scrollerRef : undefined}
        >
          {ready && (
            <Popover.Positioner
              ref={positionerRef}
              {...(testCase.options(boundary) as Popover.Positioner.Props)}
              anchor={props.anchor as Popover.Positioner.Props['anchor']}
            >
              <Popover.Popup
                initialFocus={false}
                finalFocus={false}
                render={(popupProps) => (
                  <div {...popupProps}>
                    <PopupContent
                      scene={scene}
                      arrow={
                        scene.arrow ? (
                          <Popover.Arrow ref={arrowRef} style={ARROW} />
                        ) : null
                      }
                    />
                  </div>
                )}
              />
            </Popover.Positioner>
          )}
        </Popover.Portal>
      </Popover.Root>
    )
    return (
      <>
        <Stage
          scene={scene}
          anchorRef={anchorRef}
          scrollerRef={scrollerRef}
          boundaryRef={boundaryRef}
        />
        {scene.rtl ? (
          <DirectionProvider direction="rtl">{popover}</DirectionProvider>
        ) : (
          popover
        )}
      </>
    )
  }

  const anchorFor = () => {
    switch (scene.anchorKind ?? 'element') {
      case 'element':
        return anchorRef
      case 'point':
        return virtualAnchor(pointRect(scene.anchor, 0))
      case 'touch':
        return virtualAnchor(pointRect(scene.anchor, 10))
      case 'caret':
        // A new object when the caret moves, as SuggestionMenu's virtual
        // anchor is: Base UI places again for a new anchor
        return virtualAnchor(caret.getRect, document.body)
    }
  }

  const measure = () => {
    const positioner = positionerRef.current
    if (!positioner || positioner.style.opacity === '0') return null
    const arrow = arrowRef.current
    return read(
      positioner,
      {
        side: positioner.getAttribute('data-side'),
        align: positioner.getAttribute('data-align'),
        anchorHidden: positioner.hasAttribute('data-anchor-hidden'),
      },
      arrow
        ? {
            left: arrow.style.left,
            top: arrow.style.top,
            uncentered: arrow.hasAttribute('data-uncentered'),
          }
        : null,
    )
  }

  const view = render(<Scene anchor={anchorFor()} />)
  const outcomes = [await settled(measure)]
  if (scene.scroller?.scrollBy) {
    scrollerRef.current?.scrollBy(0, scene.scroller.scrollBy)
    outcomes.push(await settled(measure))
  }
  if (scene.resize) {
    resize(anchorRef.current, scene.resize)
    outcomes.push(await settled(measure))
  }
  if (testCase.moveCaret) {
    caret.move(testCase.moveCaret)
    view.rerender(<Scene anchor={anchorFor()} />)
    outcomes.push(await settled(measure))
  }
  view.unmount()
  return outcomes
}

async function placeWithOurs(testCase: Case): Promise<Outcome[]> {
  const { scene } = testCase
  const anchorRef = React.createRef<HTMLDivElement>()
  const scrollerRef = React.createRef<HTMLDivElement>()
  const boundaryRef = React.createRef<HTMLDivElement>()
  const positionerRef = React.createRef<HTMLDivElement>()
  const arrowRef = React.createRef<HTMLDivElement>()
  const caret = caretSource(scene.anchor)
  const placementRef: { current: PlacementController | null } = {
    current: null,
  }

  function Scene() {
    const [container] = React.useState(() => {
      const portal = document.createElement('div')
      document.body.append(portal)
      return portal
    })
    React.useLayoutEffect(() => {
      const positioner = positionerRef.current
      const anchorElement = anchorRef.current
      if (!positioner || !anchorElement) return undefined
      const anchor: AnchorSource =
        scene.anchorKind === 'point' || scene.anchorKind === 'touch'
          ? {
              type: 'point',
              x: scene.anchor.left,
              y: scene.anchor.top,
              size: scene.anchorKind === 'touch' ? 10 : 0,
            }
          : scene.anchorKind === 'caret'
            ? {
                type: 'rect',
                getRect: caret.getRect,
                contextElement: document.body,
                track: 'frame',
              }
            : { type: 'element', element: anchorElement }
      const options = (testCase.ours ?? testCase.options)(boundaryRef.current)
      const placement = createPlacement(
        positioner,
        anchor,
        {
          ...options,
          direction: scene.rtl ? 'rtl' : 'ltr',
          getArrow: () => arrowRef.current,
        },
        realClock,
      )
      placementRef.current = placement
      // Its position rendered on the element, as our positioner renders the
      // snapshot's (`OverlayPositioner`), so it's read there
      const render = () =>
        renderPosition(positioner, placement.getSnapshot().position)
      render()
      const stop = placement.subscribe(render)
      placement.setOpen(true)
      return () => {
        stop()
        placement.dispose()
        container.remove()
      }
    }, [container])
    const positioner = (
      <div ref={positionerRef}>
        <PopupContent
          scene={scene}
          arrow={
            scene.arrow ? (
              <div ref={arrowRef} style={{ ...ARROW, position: 'absolute' }} />
            ) : null
          }
        />
      </div>
    )
    return (
      <>
        <Stage
          scene={scene}
          anchorRef={anchorRef}
          scrollerRef={scrollerRef}
          boundaryRef={boundaryRef}
          inScroller={scene.popupInScroller ? positioner : null}
        />
        {!scene.popupInScroller && createPortal(positioner, container)}
      </>
    )
  }

  const px = (value: number | undefined) =>
    value === undefined ? '' : `${value}px`
  const measure = () => {
    const positioner = positionerRef.current
    const placement = placementRef.current
    if (!positioner || !placement) return null
    const snapshot = placement.getSnapshot()
    if (!snapshot.positioned) return null
    return read(
      positioner,
      {
        side: snapshot.side,
        align: snapshot.align,
        anchorHidden: snapshot.anchorHidden,
      },
      arrowRef.current
        ? {
            left: px(snapshot.arrow.x),
            top: px(snapshot.arrow.y),
            uncentered: snapshot.arrow.uncentered,
          }
        : null,
    )
  }

  const view = render(<Scene />)
  const outcomes = [await settled(measure)]
  if (scene.scroller?.scrollBy) {
    scrollerRef.current?.scrollBy(0, scene.scroller.scrollBy)
    outcomes.push(await settled(measure))
  }
  if (scene.resize) {
    resize(anchorRef.current, scene.resize)
    outcomes.push(await settled(measure))
  }
  if (testCase.moveCaret) {
    // Frame tracking picks the move up on its own
    caret.move(testCase.moveCaret)
    outcomes.push(await settled(measure))
  }
  view.unmount()
  return outcomes
}

// ----------------------------------------------------------------------------
// The cases
// ----------------------------------------------------------------------------

const vw = () => window.innerWidth
const vh = () => window.innerHeight

/** An 80×30 anchor at a point. */
const at = (left: number, top: number, width = 80, height = 30): Box => ({
  left,
  top,
  width,
  height,
})

const same = (options: PlacementOptions) => () => options

const cases: Array<[string, () => Case]> = [
  // Sides and alignment
  [
    'default (bottom, centred)',
    () => ({ scene: { anchor: at(150, 200) }, options: same({}) }),
  ],
  [
    'top, start',
    () => ({
      scene: { anchor: at(150, 300) },
      options: same({ side: 'top', align: 'start' }),
    }),
  ],
  [
    'left, end',
    () => ({
      scene: { anchor: at(250, 200) },
      options: same({ side: 'left', align: 'end' }),
    }),
  ],
  [
    'right, centred',
    () => ({
      scene: { anchor: at(50, 200) },
      options: same({ side: 'right' }),
    }),
  ],
  [
    'inline-end, LTR',
    () => ({
      scene: { anchor: at(50, 200) },
      options: same({ side: 'inline-end', align: 'start' }),
    }),
  ],
  [
    'inline-start, LTR',
    () => ({
      scene: { anchor: at(250, 200) },
      options: same({ side: 'inline-start' }),
    }),
  ],
  [
    'inline-end, RTL',
    () => ({
      scene: { anchor: at(250, 200), rtl: true },
      options: same({ side: 'inline-end', align: 'start' }),
    }),
  ],
  [
    'inline-start, RTL',
    () => ({
      scene: { anchor: at(50, 200), rtl: true },
      options: same({ side: 'inline-start' }),
    }),
  ],
  [
    'bottom, start, RTL',
    () => ({
      scene: { anchor: at(150, 200), rtl: true },
      options: same({ align: 'start' }),
    }),
  ],
  [
    'list-start (as start with the list offset)',
    () => ({
      // `list-start` is ours (PopupMenu.Positioner's): `start`, moved by the
      // list's offset, which Base UI gets as `alignOffset`
      scene: { anchor: at(50, 200) },
      options: same({ side: 'right', align: 'start', alignOffset: -8 }),
      ours: same({
        side: 'right',
        align: 'list-start',
        listStartOffset: -12,
        alignOffset: 4,
      }),
      oursDiffer: { align: 'list-start' },
    }),
  ],
  // Offsets
  [
    'number offsets',
    () => ({
      scene: { anchor: at(150, 300) },
      options: same({
        side: 'top',
        align: 'start',
        sideOffset: 8,
        alignOffset: 4,
      }),
    }),
  ],
  [
    'offset functions',
    () => ({
      scene: { anchor: at(50, 200) },
      options: same({
        side: 'right',
        align: 'end',
        sideOffset: ({ side, anchor }) =>
          side === 'right' ? anchor.width / 4 : 1,
        alignOffset: ({ align, positioner }) =>
          align === 'end' ? positioner.height / 10 : 0,
      }),
    }),
  ],
  // Collisions
  [
    'flips at the bottom edge',
    () => ({
      scene: { anchor: at(150, vh() - 40) },
      options: same({ sideOffset: 6 }),
    }),
  ],
  [
    // 105.5px below: 0.5px short of the 5px padding plus Base UI's 1px bias
    'flips a pixel early near the bottom edge (bias)',
    () => ({ scene: { anchor: at(150, vh() - 135.5) }, options: same({}) }),
  ],
  [
    "side 'none' at the bottom edge",
    () => ({
      scene: { anchor: at(150, vh() - 40) },
      options: same({ collisionAvoidance: { side: 'none' } }),
    }),
  ],
  [
    "side 'shift' at the bottom edge",
    () => ({
      scene: { anchor: at(150, vh() - 40) },
      options: same({ collisionAvoidance: { side: 'shift' } }),
    }),
  ],
  [
    'flips its alignment near the left edge',
    () => ({
      scene: { anchor: at(10, 200, 40) },
      options: same({ align: 'end' }),
    }),
  ],
  [
    "align 'shift' near the left edge",
    () => ({
      scene: { anchor: at(10, 200, 40) },
      options: same({ align: 'end', collisionAvoidance: { align: 'shift' } }),
    }),
  ],
  [
    "align 'none' near the left edge",
    () => ({
      scene: { anchor: at(10, 200, 40) },
      options: same({ align: 'end', collisionAvoidance: { align: 'none' } }),
    }),
  ],
  [
    "fallbackAxisSide 'start' when neither side fits",
    () => ({
      scene: {
        anchor: at(150, 300),
        popup: { width: 120, height: vh() - 100 },
      },
      options: same({ collisionAvoidance: { fallbackAxisSide: 'start' } }),
    }),
  ],
  [
    'fallback axis side by default when neither side fits',
    () => ({
      scene: {
        anchor: at(150, 300),
        popup: { width: 120, height: vh() - 100 },
      },
      options: same({}),
    }),
  ],
  [
    'collision padding (number)',
    () => ({
      scene: { anchor: at(vw() - 45, 200, 40) },
      options: same({ collisionPadding: 12 }),
    }),
  ],
  [
    'collision padding (per side)',
    () => ({
      scene: { anchor: at(vw() - 45, 200, 40) },
      options: same({ collisionPadding: { right: 30, top: 2 } }),
    }),
  ],
  [
    'collision boundary (an element)',
    () => ({
      scene: {
        anchor: at(150, 250),
        boundary: { left: 0, top: 0, width: vw(), height: 350 },
      },
      options: (boundary) => ({ collisionBoundary: boundary ?? undefined }),
    }),
  ],
  [
    // Near the bottom of an `overflow: auto` container well above the
    // viewport's edge, with the popup inside it: the container is what it
    // flips for (the viewport has room below)
    'collision boundary (clipping ancestors): a scrolling container',
    () => ({
      scene: {
        anchor: at(20, 250),
        scroller: { box: at(100, 100, 300, 300) },
        popupInScroller: true,
      },
      options: same({ collisionBoundary: 'clipping-ancestors' }),
      premise: { side: 'top' },
    }),
  ],
  [
    // A centred popup flips after it shifts, so it lands below, shifted to
    // the edge; flipping first, it would stay on its side
    'flip/shift order: centred, shifts first',
    () => ({
      scene: {
        anchor: at(114, 424, 56, 24),
        popup: { width: 284, height: 483 },
      },
      options: same({ side: 'right' }),
      premise: { side: 'bottom', transform: 'translate(5px, 448px)' },
    }),
  ],
  [
    // An aligned popup flips first: its alignment flips to `end`
    'flip/shift order: aligned, flips first',
    () => ({
      scene: {
        anchor: at(198, 517, 72, 19),
        popup: { width: 289, height: 152 },
      },
      options: same({ side: 'right', align: 'start' }),
      premise: { side: 'bottom', align: 'end' },
    }),
  ],
  [
    'sticky, anchor scrolled above the view',
    () => ({
      scene: { anchor: at(50, -60) },
      options: same({
        side: 'right',
        collisionAvoidance: { side: 'none' },
        sticky: true,
      }),
    }),
  ],
  [
    'not sticky, anchor scrolled above the view',
    () => ({
      scene: { anchor: at(50, -60) },
      options: same({ side: 'right', collisionAvoidance: { side: 'none' } }),
    }),
  ],
  // Arrow
  [
    'arrow, centred',
    () => ({ scene: { anchor: at(150, 200), arrow: true }, options: same({}) }),
  ],
  [
    'arrow, right end',
    () => ({
      scene: { anchor: at(50, 200), arrow: true },
      options: same({ side: 'right', align: 'end' }),
    }),
  ],
  [
    'arrow, narrow anchor (start)',
    () => ({
      scene: { anchor: at(150, 200, 20, 20), arrow: true },
      options: same({ align: 'start' }),
    }),
  ],
  [
    'arrow padding, off-centre at the edge',
    () => ({
      scene: { anchor: at(0, 200, 6, 20), arrow: true },
      options: same({ arrowPadding: 12 }),
    }),
  ],
  // Position method, hidden anchor, capped popup
  [
    'positionMethod fixed',
    () => ({
      scene: { anchor: at(150, 200) },
      options: same({ positionMethod: 'fixed' }),
    }),
  ],
  [
    'hidden anchor',
    () => ({ scene: { anchor: at(150, -200) }, options: same({}) }),
  ],
  [
    'max-height: var(--available-height) near the bottom',
    () => ({
      scene: { anchor: at(150, vh() - 160), capped: true },
      options: same({}),
    }),
  ],
  // Scrolling
  [
    'anchor in a scrolling container, scrolled',
    () => ({
      scene: {
        anchor: at(20, 150),
        scroller: { box: at(100, 100, 300, 300), scrollBy: 60 },
      },
      options: same({}),
      follows: true,
    }),
  ],
  [
    'disableAnchorTracking, scrolled',
    () => ({
      scene: {
        anchor: at(20, 150),
        scroller: { box: at(100, 100, 300, 300), scrollBy: 60 },
      },
      options: same({ disableAnchorTracking: true }),
    }),
  ],
  // Anchor sources
  [
    'an empty anchor (a 0×0 caret at the origin)',
    () => ({
      scene: { anchor: at(0, 0, 0, 0), anchorKind: 'caret' },
      options: same({ align: 'start' }),
      premise: { anchorHidden: true },
    }),
  ],
  [
    // The empty check reads the anchor's rect from the popup's offset
    // parent; at the viewport's origin the overflow check hides it too, so
    // only an offset parent elsewhere tells the two apart. Here the popup is
    // in the scroller, and the caret measures 0×0 at its corner
    'an empty anchor, at its offset parent’s origin',
    () => ({
      scene: {
        anchor: at(100, 100, 0, 0),
        anchorKind: 'caret',
        scroller: { box: at(100, 100, 300, 300) },
        popupInScroller: true,
      },
      options: same({ align: 'start' }),
      premise: { anchorHidden: true },
    }),
  ],
  [
    'an anchor that grows',
    () => ({
      scene: { anchor: at(150, 200), resize: { width: 160, height: 40 } },
      options: same({}),
      follows: true,
    }),
  ],
  [
    // Shrinking inside its old box, the anchor never leaves it, so
    // `autoUpdate`'s layout-shift observer (which a growing anchor trips)
    // stays quiet: only resize tracking moves the popup
    'an anchor that shrinks (resize tracking)',
    () => ({
      scene: { anchor: at(150, 200), resize: { width: 40, height: 20 } },
      options: same({}),
      follows: true,
    }),
  ],
  [
    'an anchor that shrinks, with disableAnchorTracking',
    () => ({
      scene: { anchor: at(150, 200), resize: { width: 40, height: 20 } },
      options: same({ disableAnchorTracking: true }),
    }),
  ],
  [
    'a point (context menu)',
    () => ({
      scene: { anchor: at(150, 200, 0, 0), anchorKind: 'point' },
      options: same({ align: 'start' }),
    }),
  ],
  [
    'a touch point (10×10)',
    () => ({
      scene: { anchor: at(150, 200, 10, 10), anchorKind: 'touch' },
      options: same({ align: 'start' }),
    }),
  ],
  [
    'a caret rect, moved',
    () => ({
      scene: { anchor: at(150, 200, 2, 18), anchorKind: 'caret' },
      options: same({ align: 'start' }),
      moveCaret: { left: 190, top: 230 },
      follows: true,
    }),
  ],
]

describe('createPlacement matches Base UI 1.8.0’s Popover.Positioner', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('dir')
  })

  for (const [name, makeCase] of cases) {
    it(name, async () => {
      const testCase = makeCase()
      // Floating UI reads the popup's CSS direction for RTL
      if (testCase.scene.rtl) document.documentElement.dir = 'rtl'

      const base = await placeWithBaseUI(testCase)
      const ours = await placeWithOurs(testCase)

      if (testCase.premise) {
        expect(base[0]).toMatchObject(testCase.premise)
      }
      expect(ours).toEqual(
        base.map((outcome) => ({ ...outcome, ...testCase.oursDiffer })),
      )
      const [first, second] = base
      if (second && first) {
        if (testCase.follows) expect(second.transform).not.toBe(first.transform)
        else expect(second.transform).toBe(first.transform)
      }
    })
  }
})
