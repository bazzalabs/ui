import { computePosition, type Platform } from '@floating-ui/dom'
import { describe, expect, it } from 'vitest'
import { createFakeClock } from '../platform/clock.js'
import type { AnchorSource } from './anchor-source.js'
import {
  createPlacement,
  type PlacementController,
  type PlacementEnvironment,
  type PlacementOptions,
} from './create-placement.js'

// ============================================================================
// A fake DOM: a 1000×800 viewport, elements with rects, styles that log
// ============================================================================

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface FakeElement {
  box: Box
  clientWidth: number
  clientHeight: number
  style: FakeStyle
  getBoundingClientRect(): ReturnType<typeof rectOf>
}

interface FakeStyle {
  values: Map<string, string>
  setProperty(name: string, value: string): void
  removeProperty(name: string): void
}

const VIEWPORT: Box = { x: 0, y: 0, width: 1000, height: 800 }

function rectOf(box: Box) {
  return {
    ...box,
    top: box.y,
    left: box.x,
    right: box.x + box.width,
    bottom: box.y + box.height,
  }
}

/**
 * The popup's style as its binding renders it: its position from the
 * placement's snapshot (`position`, as Base UI's `floatingStyles`: unplaced,
 * `fixed` at the corner and unseen, until a pass places it), its available
 * size seeded at the viewport's, under what the placement writes on the
 * element (its variables, its transform origin).
 */
function rendered(popup: FakeElement, placement: PlacementController) {
  return (name: string): string | undefined => {
    const { position } = placement.getSnapshot()
    switch (name) {
      case 'position':
        return position?.strategy ?? 'fixed'
      case 'left':
      case 'top':
        return '0px'
      case 'transform':
        return position
          ? `translate(${position.x}px, ${position.y}px)`
          : undefined
      case 'will-change':
        return position?.willChange ? 'transform' : undefined
      case 'opacity':
        return position ? undefined : '0'
    }
    const written = popup.style.values.get(name)
    if (written !== undefined) return written
    if (name === '--available-width') return '100vw'
    if (name === '--available-height') return '100vh'
    return undefined
  }
}

function fakeDom(
  options: { rtl?: boolean; dpr?: number; viewport?: Box } = {},
) {
  const viewport = options.viewport ?? VIEWPORT
  const log: string[] = []
  const boundaries: unknown[] = []
  const autoUpdates: Array<{
    reference: unknown
    options: Record<string, unknown>
    stopped: boolean
    update: () => void
  }> = []

  const element = (box: Box): FakeElement => {
    const values = new Map<string, string>()
    return {
      box,
      clientWidth: box.width,
      clientHeight: box.height,
      style: {
        values,
        setProperty(name, value) {
          log.push(`write ${name}`)
          values.set(name, value)
        },
        removeProperty(name) {
          log.push(`write ${name}`)
          values.delete(name)
        },
      },
      getBoundingClientRect: () => rectOf(box),
    }
  }

  const platform: Platform = {
    async getElementRects({ reference, floating }) {
      log.push('read rects')
      const anchor = (reference as FakeElement).getBoundingClientRect()
      const popup = (floating as unknown as FakeElement).box
      return {
        reference: {
          x: anchor.x,
          y: anchor.y,
          width: anchor.width,
          height: anchor.height,
        },
        floating: { x: 0, y: 0, width: popup.width, height: popup.height },
      }
    },
    async getDimensions(el) {
      log.push('read dimensions')
      const { box } = el as unknown as FakeElement
      return { width: box.width, height: box.height }
    },
    async getClippingRect({ boundary }) {
      log.push('read clipping')
      boundaries.push(boundary)
      const custom = boundary as FakeElement | string
      return typeof custom === 'object' && 'box' in custom
        ? custom.box
        : viewport
    },
    isRTL: () => options.rtl ?? false,
    // The rest of the DOM platform, over fakes: every element is its own
    // document, offset parent and scale
    getDocumentElement: (el) => el as HTMLElement,
    getOffsetParent: (el) => el,
    isElement: (value) =>
      typeof value === 'object' && value !== null && 'box' in value,
    getScale: () => ({ x: 1, y: 1 }),
    getClientRects: () => [],
    convertOffsetParentRelativeRectToViewportRelativeRect: ({ rect }) => rect,
  }

  const environment: PlacementEnvironment = {
    computePosition: (reference, floating, config) =>
      computePosition(reference, floating, { ...config, platform }),
    autoUpdate(reference, _floating, update, autoUpdateOptions) {
      const entry = {
        reference,
        options: { ...autoUpdateOptions },
        stopped: false,
        update,
      }
      autoUpdates.push(entry)
      update()
      return () => {
        entry.stopped = true
      }
    },
    devicePixelRatio: () => options.dpr ?? 1,
    createFallbackArrow: () =>
      element({ x: 0, y: 0, width: 0, height: 0 }) as unknown as Element,
    supports: () => true,
  }

  return { log, boundaries, autoUpdates, element, environment }
}

/** Lets Floating UI's passes finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

interface DomOptions {
  rtl?: boolean
  dpr?: number
  popup?: Box
  viewport?: Box
}

function setup(
  anchorBox: Box,
  options: PlacementOptions = {},
  dom: DomOptions = {},
) {
  const fake = fakeDom(dom)
  const popup = fake.element(
    dom.popup ?? { x: 0, y: 0, width: 200, height: 100 },
  )
  const anchorElement = fake.element(anchorBox)
  const clock = createFakeClock()
  const placement = createPlacement(
    popup as unknown as HTMLElement,
    { type: 'element', element: anchorElement as unknown as Element },
    options,
    clock,
    fake.environment,
  )
  // What the positioner shows, and what the placement wrote on it
  const style = rendered(popup, placement)
  const written = (name: string) => popup.style.values.get(name)
  return { ...fake, popup, anchorElement, clock, placement, style, written }
}

async function placed(
  anchorBox: Box,
  options: PlacementOptions = {},
  dom: DomOptions = {},
) {
  const context = setup(anchorBox, options, dom)
  context.placement.setOpen(true)
  await settle()
  return context
}

// An anchor in the middle of the viewport, and the popup's position under it
const MIDDLE: Box = { x: 400, y: 300, width: 80, height: 20 }

// ============================================================================
// Sides and alignment
// ============================================================================

describe('createPlacement: sides and alignment', () => {
  it('places the popup centred below the anchor by default', async () => {
    const { style, placement } = await placed(MIDDLE)

    expect(style('transform')).toBe('translate(340px, 320px)')
    expect(placement.getSnapshot()).toMatchObject({
      positioned: true,
      side: 'bottom',
      align: 'center',
      physicalSide: 'bottom',
      anchorHidden: false,
    })
  })

  it.each([
    ['top', 'start', 'translate(400px, 200px)'],
    ['bottom', 'end', 'translate(280px, 320px)'],
    ['right', 'center', 'translate(480px, 260px)'],
    ['left', 'start', 'translate(200px, 300px)'],
  ] as const)('places it on the %s, aligned %s', async (side, align, transform) => {
    const { style, placement } = await placed(MIDDLE, { side, align })

    expect(style('transform')).toBe(transform)
    expect(placement.getSnapshot()).toMatchObject({ side, align })
  })

  it('places a logical side by the direction, and reports it as asked', async () => {
    const ltr = await placed(MIDDLE, { side: 'inline-end' })
    expect(ltr.style('transform')).toBe('translate(480px, 260px)')
    expect(ltr.placement.getSnapshot()).toMatchObject({
      side: 'inline-end',
      physicalSide: 'right',
    })

    const rtl = await placed(
      MIDDLE,
      { side: 'inline-end', direction: 'rtl' },
      { rtl: true },
    )
    expect(rtl.style('transform')).toBe('translate(200px, 260px)')
    expect(rtl.placement.getSnapshot()).toMatchObject({
      side: 'inline-end',
      physicalSide: 'left',
    })
  })

  it('aligns a list to the anchor on a horizontal side (`list-start`)', async () => {
    const { style, placement } = await placed(MIDDLE, {
      side: 'right',
      align: 'list-start',
      listStartOffset: -12,
      alignOffset: 2,
    })

    expect(style('transform')).toBe('translate(480px, 290px)')
    expect(placement.getSnapshot().align).toBe('list-start')
  })

  it('aligns `list-start` as `start`, without its offset, on a vertical side', async () => {
    const { style, placement } = await placed(MIDDLE, {
      side: 'bottom',
      align: 'list-start',
      listStartOffset: -12,
    })

    expect(style('transform')).toBe('translate(400px, 320px)')
    expect(placement.getSnapshot().align).toBe('start')
  })
})

// ============================================================================
// Offsets
// ============================================================================

describe('createPlacement: offsets', () => {
  it('moves the popup away from the anchor by `sideOffset` and along it by `alignOffset`', async () => {
    const { style } = await placed(MIDDLE, {
      align: 'start',
      sideOffset: 8,
      alignOffset: 4,
    })

    expect(style('transform')).toBe('translate(404px, 328px)')
  })

  it("works out an offset function from the placement's side, alignment and sizes", async () => {
    const calls: unknown[] = []
    const { style } = await placed(MIDDLE, {
      side: 'inline-start',
      align: 'end',
      sideOffset: (data) => {
        calls.push(data)
        return data.anchor.height
      },
    })

    expect(calls[0]).toEqual({
      side: 'inline-start',
      align: 'end',
      anchor: { width: 80, height: 20 },
      positioner: { width: 200, height: 100 },
    })
    expect(style('transform')).toBe('translate(180px, 220px)')
  })
})

// ============================================================================
// Collisions
// ============================================================================

const NEAR_BOTTOM: Box = { x: 400, y: 750, width: 80, height: 20 }
const NEAR_LEFT: Box = { x: 10, y: 300, width: 80, height: 20 }

describe('createPlacement: collisions', () => {
  it('flips to the other side when the popup has no room on its own', async () => {
    const { style, placement } = await placed(NEAR_BOTTOM)

    expect(style('transform')).toBe('translate(340px, 650px)')
    expect(placement.getSnapshot().side).toBe('top')
  })

  it("keeps its side with `collisionAvoidance.side: 'none'`", async () => {
    const { placement } = await placed(NEAR_BOTTOM, {
      collisionAvoidance: { side: 'none' },
    })

    expect(placement.getSnapshot().side).toBe('bottom')
  })

  it("shifts along its side instead with `collisionAvoidance.side: 'shift'`", async () => {
    const { style, placement } = await placed(NEAR_BOTTOM, {
      collisionAvoidance: { side: 'shift' },
    })

    expect(style('transform')).toBe('translate(340px, 695px)')
    expect(placement.getSnapshot().side).toBe('bottom')
  })

  it('flips its alignment when it has no room for it', async () => {
    const { style, placement } = await placed(NEAR_LEFT, { align: 'end' })

    expect(style('transform')).toBe('translate(10px, 320px)')
    expect(placement.getSnapshot().align).toBe('start')
  })

  it("shifts instead of flipping its alignment with `collisionAvoidance.align: 'shift'`", async () => {
    const { style, placement } = await placed(NEAR_LEFT, {
      align: 'end',
      collisionAvoidance: { align: 'shift' },
    })

    expect(style('transform')).toBe('translate(5px, 320px)')
    expect(placement.getSnapshot().align).toBe('end')
  })

  it('keeps `collisionPadding` from the boundary, per side', async () => {
    const right: Box = { x: 950, y: 300, width: 40, height: 20 }
    const byDefault = await placed(right)
    expect(byDefault.style('transform')).toBe('translate(795px, 320px)')

    const padded = await placed(right, { collisionPadding: { right: 20 } })
    expect(padded.style('transform')).toBe('translate(780px, 320px)')
  })

  it("avoids `collisionBoundary`, read as Floating UI's boundary", async () => {
    const fake = fakeDom()
    const boundary = fake.element({ x: 0, y: 0, width: 1000, height: 400 })
    const near: Box = { x: 400, y: 350, width: 80, height: 20 }
    const { style, boundaries, placement } = await placed(near, {
      collisionBoundary: boundary as unknown as Element,
    })
    expect(boundaries).toContain(boundary)
    expect(placement.getSnapshot().side).toBe('top')
    expect(style('transform')).toBe('translate(340px, 250px)')

    const clipping = await placed(MIDDLE, {
      collisionBoundary: 'clipping-ancestors',
    })
    expect(clipping.boundaries).toContain('clippingAncestors')
  })

  it.each([
    [undefined, 'right'],
    ['end', 'right'],
    ['start', 'left'],
    ['none', 'bottom'],
  ] as const)("tries the other axis's %s side when neither side of its own fits", async (fallbackAxisSide, side) => {
    const { placement } = await placed(
      MIDDLE,
      { collisionAvoidance: { fallbackAxisSide } },
      { popup: { x: 0, y: 0, width: 200, height: 500 } },
    )

    expect(placement.getSnapshot().side).toBe(side)
  })

  it('flips a pixel early, with a bias to the side asked for', async () => {
    // Below, 0.5px short of the 5px padding plus Base UI's 1px bias
    const { placement } = await placed({
      x: 400,
      y: 674.5,
      width: 80,
      height: 20,
    })

    expect(placement.getSnapshot().side).toBe('top')
  })

  it('flips before it shifts an aligned popup, and shifts first otherwise', async () => {
    // Base UI's order: `flip()` then `shift()` for an aligned popup that
    // flips its alignment, `shift()` first when it's centred or shifts
    const aligned = await placed(
      { x: 91, y: 408, width: 270, height: 43 },
      { align: 'start' },
      { popup: { x: 0, y: 0, width: 264, height: 531 } },
    )
    expect(aligned.style('transform')).toBe('translate(361px, 5px)')
    expect(aligned.placement.getSnapshot()).toMatchObject({
      side: 'right',
      align: 'end',
    })

    const shifting = await placed(
      { x: 421, y: 476, width: 125, height: 48 },
      {
        side: 'left',
        align: 'start',
        collisionAvoidance: { align: 'shift' },
        sticky: true,
      },
      { popup: { x: 0, y: 0, width: 466, height: 474 } },
    )
    expect(shifting.style('transform')).toBe('translate(5px, 321px)')
    expect(shifting.placement.getSnapshot().side).toBe('left')
  })

  it('keeps a sticky popup in view once the anchor scrolls out of it', async () => {
    const above: Box = { x: 400, y: -200, width: 80, height: 20 }
    const loose = await placed(above, {
      side: 'right',
      collisionAvoidance: { side: 'none' },
    })
    const sticky = await placed(above, {
      side: 'right',
      collisionAvoidance: { side: 'none' },
      sticky: true,
    })

    // Without `sticky`, `limitShift` lets the popup follow its anchor out
    expect(loose.style('transform')).toBe('translate(480px, -180px)')
    expect(sticky.style('transform')).toBe('translate(480px, 5px)')
  })
})

// ============================================================================
// CSS variables and data
// ============================================================================

describe('createPlacement: CSS variables and data', () => {
  it('sets the available size, and the anchor size snapped to device pixels', async () => {
    const { style } = await placed(
      { x: 100.3, y: 300, width: 80.2, height: 20.3 },
      {},
      { dpr: 2 },
    )

    expect(style('--available-width')).toBe('990px')
    expect(style('--available-height')).toBe('474.7px')
    expect(style('--anchor-width')).toBe('80px')
    expect(style('--anchor-height')).toBe('20.5px')
  })

  it.each([
    [{}, '100px 0px'],
    [{ align: 'start' as const }, '0% 0px'],
    [{ align: 'end' as const }, '100% 0px'],
    [{ side: 'top' as const, sideOffset: 4 }, '100px calc(100% + 4px)'],
    [{ side: 'right' as const, sideOffset: 4 }, '-4px 50px'],
  ])('sets the transform origin (%o)', async (options, origin) => {
    const { style } = await placed(MIDDLE, options)

    expect(style('--transform-origin')).toBe(origin)
  })

  it('grows a start-aligned popup from its right edge in RTL', async () => {
    const { style } = await placed(MIDDLE, { align: 'start' }, { rtl: true })

    expect(style('--transform-origin')).toBe('100% 0px')
  })

  it('places the arrow, and grows the popup from it', async () => {
    const fake = fakeDom()
    const arrow = fake.element({ x: 0, y: 0, width: 10, height: 10 })
    const { placement, style } = await placed(MIDDLE, {
      align: 'start',
      getArrow: () => arrow as unknown as Element,
    })

    expect(placement.getSnapshot().arrow).toEqual({
      x: 35,
      y: undefined,
      uncentered: false,
    })
    expect(style('--transform-origin')).toBe('40px 0px')
  })

  it('reports an arrow its padding keeps from the anchor (off-centre)', async () => {
    const fake = fakeDom()
    const arrow = fake.element({ x: 0, y: 0, width: 10, height: 10 })
    // A narrow anchor at the edge: the popup shifts in, and the arrow stops
    // at its padding short of the anchor's centre
    const { placement } = await placed(
      { x: 0, y: 300, width: 4, height: 20 },
      { getArrow: () => arrow as unknown as Element },
    )

    expect(placement.getSnapshot().arrow).toEqual({
      x: 5,
      y: undefined,
      uncentered: true,
    })
  })

  it('reports the anchor hidden when it is clipped from view', async () => {
    const { placement } = await placed({
      x: 400,
      y: -500,
      width: 80,
      height: 20,
    })

    expect(placement.getSnapshot().anchorHidden).toBe(true)
  })

  it('reports the anchor hidden when it is measured empty at the origin, though in view', async () => {
    // The viewport reaches past the origin, so the empty anchor isn't clipped
    const viewport = { x: -100, y: -100, width: 1100, height: 900 }
    const empty = await placed(
      { x: 0, y: 0, width: 0, height: 0 },
      {},
      { viewport },
    )
    expect(empty.placement.getSnapshot().anchorHidden).toBe(true)

    const point = await placed(
      { x: 0, y: 0, width: 1, height: 0 },
      {},
      { viewport },
    )
    expect(point.placement.getSnapshot().anchorHidden).toBe(false)
  })
})

// ============================================================================
// Styles, and when they're written
// ============================================================================

describe('createPlacement: styles', () => {
  it('keeps the popup in view and unseen until it is placed', () => {
    const { placement, style } = setup(MIDDLE)
    placement.setOpen(true)

    expect(style('position')).toBe('fixed')
    expect(style('opacity')).toBe('0')
    expect(style('--available-width')).toBe('100vw')
    expect(style('--available-height')).toBe('100vh')
    expect(placement.getSnapshot().positioned).toBe(false)
  })

  it('positions with `positionMethod`, rounded to device pixels', async () => {
    const absolute = await placed({ x: 400.3, y: 300, width: 80, height: 20 })
    expect(absolute.style('position')).toBe('absolute')
    expect(absolute.style('opacity')).toBeUndefined()
    expect(absolute.style('transform')).toBe('translate(340px, 320px)')
    expect(absolute.style('will-change')).toBeUndefined()

    const fixed = await placed(
      { x: 400.3, y: 300, width: 80, height: 20 },
      { positionMethod: 'fixed' },
      { dpr: 2 },
    )
    expect(fixed.style('position')).toBe('fixed')
    expect(fixed.style('transform')).toBe('translate(340.5px, 320px)')
    expect(fixed.style('will-change')).toBe('transform')
  })

  it('reads before it reports the position', async () => {
    const { placement, log } = setup(MIDDLE)
    placement.subscribe(() => {
      if (placement.getSnapshot().position) log.push('report position')
    })
    placement.setOpen(true)
    log.length = 0
    await settle()

    const firstReport = log.indexOf('report position')
    expect(firstReport).toBeGreaterThan(0)
    expect(log.slice(firstReport).some((op) => op.startsWith('read'))).toBe(
      false,
    )
  })
})

// ============================================================================
// Tracking
// ============================================================================

describe('createPlacement: tracking', () => {
  it('tracks the anchor only while open', async () => {
    const { placement, autoUpdates } = setup(MIDDLE)
    expect(autoUpdates).toHaveLength(0)

    placement.setOpen(true)
    expect(autoUpdates).toHaveLength(1)
    expect(autoUpdates[0]?.options).toEqual({
      ancestorScroll: true,
      elementResize: true,
      layoutShift: true,
      animationFrame: false,
    })

    placement.setOpen(false)
    expect(autoUpdates[0]?.stopped).toBe(true)
    expect(placement.getSnapshot().positioned).toBe(false)
  })

  it('stops following the anchor with `disableAnchorTracking`', () => {
    const { placement, autoUpdates } = setup(MIDDLE, {
      disableAnchorTracking: true,
    })
    placement.setOpen(true)

    expect(autoUpdates[0]?.options).toEqual({
      ancestorScroll: false,
      elementResize: false,
      layoutShift: false,
      animationFrame: false,
    })
  })

  it('tracks again with the new setting when `disableAnchorTracking` changes', () => {
    const { placement, autoUpdates } = setup(MIDDLE)
    placement.setOpen(true)
    placement.setOptions({ disableAnchorTracking: true })

    expect(autoUpdates[0]?.stopped).toBe(true)
    expect(autoUpdates[1]?.options.ancestorScroll).toBe(false)
  })

  it('places the popup again when its options change while open, not while closed', async () => {
    const { placement, style } = setup(MIDDLE)
    placement.setOptions({ side: 'top' })
    expect(style('transform')).toBeUndefined()

    placement.setOpen(true)
    await settle()
    expect(style('transform')).toBe('translate(340px, 200px)')

    placement.setOptions({ side: 'bottom' })
    await settle()
    expect(style('transform')).toBe('translate(340px, 320px)')
  })

  it('writes nothing from a pass that finishes after the popup closes', async () => {
    const { placement, style } = setup(MIDDLE)
    placement.setOpen(true)
    placement.setOpen(false)
    await settle()

    expect(style('transform')).toBeUndefined()
    expect(style('--available-height')).toBe('100vh')
    expect(placement.getSnapshot().positioned).toBe(false)
  })

  it('writes only the latest pass when an earlier one finishes after it', async () => {
    const context = setup(MIDDLE)
    const held: Array<() => void> = []
    const compute = context.environment.computePosition
    context.environment.computePosition = async (...args) => {
      const result = await compute(...args)
      if (held.length === 0) {
        // The first pass finishes only once the second has
        await new Promise<void>((resolve) => held.push(resolve))
      }
      return result
    }
    context.placement.setOpen(true)
    context.placement.setOptions({ side: 'top' })
    await settle()
    expect(context.style('transform')).toBe('translate(340px, 200px)')

    held[0]?.()
    await settle()
    expect(context.style('transform')).toBe('translate(340px, 200px)')
  })

  it('tracks a new anchor once it changes while open', async () => {
    const { placement, autoUpdates, style, element } = setup(MIDDLE)
    placement.setOpen(true)
    const other = element({ x: 100, y: 100, width: 80, height: 20 })
    placement.setAnchor({
      type: 'element',
      element: other as unknown as Element,
    })
    await settle()

    expect(autoUpdates[0]?.stopped).toBe(true)
    expect(autoUpdates[1]?.reference).toBe(other)
    expect(style('transform')).toBe('translate(40px, 120px)')
  })

  it('tells its subscribers when where it placed the popup changes', async () => {
    const { placement } = setup(NEAR_BOTTOM)
    const sides: string[] = []
    placement.subscribe(() => sides.push(placement.getSnapshot().side))
    placement.setOpen(true)
    await settle()
    placement.setOptions({ collisionAvoidance: { side: 'none' } })
    await settle()

    expect(sides).toEqual(['top', 'bottom'])
  })
})

// ============================================================================
// Before the first pass, and after dispose()
// ============================================================================

describe('createPlacement: the first snapshot', () => {
  it('starts from the side and alignment asked for, until a pass places it', async () => {
    const { placement } = setup(NEAR_BOTTOM, {
      side: 'inline-end',
      align: 'list-start',
      direction: 'rtl',
    })
    expect(placement.getSnapshot()).toMatchObject({
      positioned: false,
      side: 'inline-end',
      align: 'list-start',
      physicalSide: 'left',
    })

    placement.setOptions({ side: 'top', align: 'list-start' })
    expect(placement.getSnapshot()).toMatchObject({
      positioned: false,
      side: 'top',
      align: 'start',
      physicalSide: 'top',
    })

    placement.setOptions({ side: 'bottom', align: 'end' })
    placement.setOpen(true)
    await settle()
    // Placed: where the pass put it (flipped), not where it was asked
    expect(placement.getSnapshot()).toMatchObject({
      positioned: true,
      side: 'top',
      align: 'end',
    })
  })
})

describe('createPlacement: dispose()', () => {
  it('stops tracking, cancels its frame, drops a pass in flight and its subscribers', async () => {
    let left = 400
    const fake = fakeDom()
    const popup = fake.element({ x: 0, y: 0, width: 200, height: 100 })
    const clock = createFakeClock()
    const placement = createPlacement(
      popup as unknown as HTMLElement,
      {
        type: 'rect',
        getRect: () => ({
          left,
          top: 300,
          right: left + 2,
          bottom: 316,
          width: 2,
          height: 16,
        }),
        track: 'frame',
      },
      { align: 'start' },
      clock,
      fake.environment,
    )
    let told = 0
    placement.subscribe(() => {
      told += 1
    })
    placement.setOpen(true)
    // The first pass is in flight when it's disposed
    placement.dispose()
    await settle()

    expect(fake.autoUpdates[0]?.stopped).toBe(true)
    // The pass dropped: no position reported
    expect(placement.getSnapshot().position).toBeNull()
    expect(told).toBe(0)

    left = 420
    let frames = 0
    const requestFrame = clock.requestFrame
    clock.requestFrame = (callback) => {
      frames += 1
      return requestFrame(callback)
    }
    clock.flushFrames()
    await settle()
    expect(frames).toBe(0)
    expect(popup.style.values.get('transform')).toBeUndefined()
  })

  it('ignores every call after it', async () => {
    const { placement, autoUpdates, style, element } = setup(MIDDLE)
    placement.dispose()
    let told = 0
    placement.subscribe(() => {
      told += 1
    })

    placement.setOpen(true)
    placement.setOptions({ side: 'top' })
    placement.setAnchor({
      type: 'element',
      element: element(MIDDLE) as unknown as Element,
    })
    await placement.update()
    await settle()

    expect(autoUpdates).toHaveLength(0)
    // Unplaced as it was made, and placed no more
    expect(style('position')).toBe('fixed')
    expect(style('transform')).toBeUndefined()
    expect(placement.getSnapshot()).toMatchObject({
      positioned: false,
      side: 'bottom',
    })
    expect(told).toBe(0)
  })
})

// ============================================================================
// Anchor sources
// ============================================================================

function placedAt(anchor: AnchorSource, options: PlacementOptions = {}) {
  const fake = fakeDom()
  const popup = fake.element({ x: 0, y: 0, width: 200, height: 100 })
  const clock = createFakeClock()
  const placement = createPlacement(
    popup as unknown as HTMLElement,
    anchor,
    options,
    clock,
    fake.environment,
  )
  const style = rendered(popup, placement)
  return { ...fake, popup, clock, placement, style }
}

describe('createPlacement: anchor sources', () => {
  it('places the popup at a point, and a touch point as a square', async () => {
    const point = placedAt(
      { type: 'point', x: 400, y: 300 },
      { align: 'start' },
    )
    point.placement.setOpen(true)
    await settle()
    expect(point.style('transform')).toBe('translate(400px, 300px)')

    const touch = placedAt(
      { type: 'point', x: 400, y: 300, size: 10 },
      { align: 'start' },
    )
    touch.placement.setOpen(true)
    await settle()
    expect(touch.style('transform')).toBe('translate(400px, 310px)')
  })

  it('places it against a measured rect, keeping the last one when it measures none', async () => {
    let rect: {
      left: number
      top: number
      width: number
      height: number
    } | null = { left: 400, top: 300, width: 2, height: 16 }
    const { placement, style } = placedAt(
      {
        type: 'rect',
        getRect: () =>
          rect && {
            ...rect,
            right: rect.left + rect.width,
            bottom: rect.top + rect.height,
          },
        track: 'resize',
      },
      { align: 'start' },
    )
    placement.setOpen(true)
    await settle()
    expect(style('transform')).toBe('translate(400px, 316px)')

    rect = null
    await placement.update()
    expect(style('transform')).toBe('translate(400px, 316px)')
  })

  it('measures a frame-tracked rect every frame while open, and places the popup when it moves', async () => {
    let left = 400
    const { placement, clock, style } = placedAt(
      {
        type: 'rect',
        getRect: () => ({
          left,
          top: 300,
          right: left + 2,
          bottom: 316,
          width: 2,
          height: 16,
        }),
        track: 'frame',
      },
      { align: 'start' },
    )
    placement.setOpen(true)
    await settle()
    expect(style('transform')).toBe('translate(400px, 316px)')

    left = 420
    clock.flushFrames()
    await settle()
    expect(style('transform')).toBe('translate(420px, 316px)')

    placement.setOpen(false)
    left = 440
    clock.flushFrames()
    await settle()
    // Unplaced once closed, as Base UI's, and not placed again
    expect(style('transform')).toBeUndefined()
    expect(style('position')).toBe('fixed')
  })

  it('is unplaced as it’s made, and again once closed, its variables kept', async () => {
    const { placement, style } = placedAt({ type: 'point', x: 10, y: 10 }, {})
    expect([
      style('position'),
      style('opacity'),
      style('--available-width'),
    ]).toEqual(['fixed', '0', '100vw'])
    placement.setOpen(true)
    await settle()
    expect(style('opacity')).toBeUndefined()
    const placedWidth = style('--available-width')

    placement.setOpen(false)
    expect([
      style('position'),
      style('left'),
      style('top'),
      style('transform'),
      style('opacity'),
      style('--available-width'),
    ]).toEqual(['fixed', '0px', '0px', undefined, '0', placedWidth])
  })

  it('reports its position for its binding to render, writing none of it on the element', async () => {
    const { written: style, placement } = setup(MIDDLE, {}, { dpr: 2 })
    const owned = [
      'position',
      'left',
      'top',
      'transform',
      'opacity',
      'will-change',
    ]
    expect(owned.map(style)).toEqual(owned.map(() => undefined))
    expect(placement.getSnapshot().position).toBeNull()

    placement.setOpen(true)
    await settle()
    expect(owned.map(style)).toEqual(owned.map(() => undefined))
    // Its variables written still, as Base UI's middleware writes them
    expect(style('--anchor-width')).toBe('80px')
    expect(style('--transform-origin')).toBeDefined()
    expect(placement.getSnapshot().position).toEqual({
      strategy: 'absolute',
      x: 340,
      y: 320,
      willChange: true,
    })

    placement.setOpen(false)
    expect(owned.map(style)).toEqual(owned.map(() => undefined))
    expect(placement.getSnapshot()).toMatchObject({
      positioned: false,
      position: null,
    })
  })

  it('asks for no frames for an element, a point or a resize-tracked rect', () => {
    const getRect = () => ({
      left: 0,
      top: 0,
      right: 1,
      bottom: 1,
      width: 1,
      height: 1,
    })
    for (const anchor of [
      { type: 'point', x: 1, y: 1 },
      { type: 'rect', getRect, track: 'resize' },
    ] as AnchorSource[]) {
      const { placement, clock } = placedAt(anchor)
      const requestFrame = clock.requestFrame
      let frames = 0
      clock.requestFrame = (callback) => {
        frames += 1
        return requestFrame(callback)
      }
      placement.setOpen(true)
      expect(frames).toBe(0)
    }
  })

  it('asks for no frames for a frame-tracked rect with `disableAnchorTracking`', () => {
    const { placement, clock } = placedAt(
      {
        type: 'rect',
        getRect: () => null,
        track: 'frame',
      },
      { disableAnchorTracking: true },
    )
    let frames = 0
    const requestFrame = clock.requestFrame
    clock.requestFrame = (callback) => {
      frames += 1
      return requestFrame(callback)
    }
    placement.setOpen(true)

    expect(frames).toBe(0)
  })
})
