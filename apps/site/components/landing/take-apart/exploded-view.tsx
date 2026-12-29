'use client'

/* A picture, pulled apart: a stack of plates drawn in hairlines, each with its own name.
   Everything is placed by one camera, written straight to the page on each frame, so lines stay a
   pixel wide at any size. */
import { useEffect, useLayoutEffect, useRef } from 'react'
import { type Camera, type Lens, lensDefaults, MAX_SCALE } from '../scene/types'
import { useReducedMotion } from '../scene/use-media'
import { type Spring, spring, stepSpring } from './spring'
import type { Box, Callout, Figure } from './types'

type Point = [x: number, y: number]
export type Padding = [top: number, right: number, bottom: number, left: number]

/** Where the camera is and how the picture is drawn. */
type Pose = {
  perspective: number
  scale: number
  /** Heights keep their size while the picture turns, then grow with it. */
  heightScale: number
  x: number
  y: number
  rotateX: number
  rotateY: number
  rotateZ: number
}

const OPEN_PERSPECTIVE = 3600
const DEFAULT_RADIUS = 12
/** How far apart two names on one side are, and how far from the edge. */
const NAME_GAP = 30
const NAME_EDGE = 20

const mix = (from: number, to: number, t: number) => from + (to - from) * t
const clamp = (value: number) => Math.min(1, Math.max(0, value))

const CORNER_STEPS = 5
/** The points of a rounded box, clockwise from the top right corner. */
function outlineOf([x, y, width, height]: Box, radius: number): Point[] {
  const corners = [
    [x + width - radius, y + radius, -90],
    [x + width - radius, y + height - radius, 0],
    [x + radius, y + height - radius, 90],
    [x + radius, y + radius, 180],
  ] as const
  return corners.flatMap(([cx, cy, start]) =>
    Array.from({ length: CORNER_STEPS + 1 }, (_, i): Point => {
      const angle = ((start + (90 * i) / CORNER_STEPS) * Math.PI) / 180
      return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
    }),
  )
}
/** One point on each corner, where a post stands. */
const POST_POINTS = [2, 8, 14, 20]

const pathOf = (points: Point[], close = true) =>
  `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}${close ? 'Z' : ''}`

/** Where a point of the drawing lands on the page. */
function project(m: DOMMatrix, x: number, y: number, z: number): Point {
  const w = m.m14 * x + m.m24 * y + m.m34 * z + m.m44
  return [
    (m.m11 * x + m.m21 * y + m.m31 * z + m.m41) / w,
    (m.m12 * x + m.m22 * y + m.m32 * z + m.m42) / w,
  ]
}

const Copied = ({ node }: { node: HTMLElement }) => {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    ref.current!.replaceChildren(node)
  }, [node])
  return <div ref={ref} className="absolute inset-0" />
}

export const CalloutName = ({ callout }: { callout: Callout }) =>
  callout.yours ? (
    <span className="font-sans text-[13px]">{callout.name}</span>
  ) : (
    callout.name
  )

export function ExplodedView({
  figure,
  camera,
  lens,
  active,
  open,
  onPick,
  padding,
  side,
  showNames,
}: {
  figure: Figure
  /** The picture it comes out of, so its first frame lands on that one's last. */
  camera: Camera
  lens: Lens
  /** The callout being pointed at. */
  active: number | null
  open: boolean
  onPick: (index: number) => void
  padding: Padding
  /** Room kept clear on the right, past the names. */
  side: number
  showNames: boolean
}) {
  const root = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const latest = useRef({ active, open, padding, reduced, side })
  latest.current = { active, open, padding, reduced, side }
  const wake = useRef<() => void>(() => {})
  const { plates, callouts, threads } = figure

  // biome-ignore lint/correctness/useExhaustiveDependencies: the camera and lens are the picture's last ones, and come with the figure
  useLayoutEffect(() => {
    const el = root.current!
    const all = <T extends Element>(selector: string) => [
      ...el.querySelectorAll<T>(selector),
    ]
    const faces = all<HTMLElement>('[data-face]')
    const undersides = all<SVGGElement>('[data-underside]')
    const edges = all<SVGPathElement>('[data-edge]')
    const leadLines = all<SVGGElement>('[data-lead-line]')
    const names = all<HTMLElement>('[data-name]')
    const threadLines = all<SVGPathElement>('[data-thread]')

    const heights = plates.map((plate) => spring(plate.closedHeight))
    /** A plate that's pointed at rises a little. */
    const rises = plates.map(() => spring(0))
    /** 0 as the picture was, 1 pulled apart. */
    const opening = spring(0)
    /** The drawing leans towards the mouse. */
    const leanX = spring(0)
    const leanZ = spring(0)

    const indexOf = new Map(plates.map((plate, i) => [plate.id, i]))
    const outlines = plates.map(({ box, radius = DEFAULT_RADIUS }) =>
      outlineOf(box, Math.min(radius, box[3] / 2)),
    )

    let width = 0
    let height = 0
    let nameRoom = { left: 0, right: 0 }
    let wasOpen = false
    let onScreen = true
    let raf = 0
    let lastFrame = 0
    /** The picture's pose, and the open drawing's. */
    let poses: { from: Pose; to: Pose } | null = null

    /** Turns round the same point of the interface as the picture's camera does. */
    const matrixOf = (pose: Pose) => {
      const perspective = new DOMMatrix()
      perspective.m34 = -1 / pose.perspective
      return new DOMMatrix()
        .translateSelf(width / 2, height / 2)
        .multiply(perspective)
        .multiply(
          new DOMMatrix()
            .translateSelf(pose.x, pose.y)
            .scaleSelf(pose.scale, pose.scale, pose.heightScale),
        )
        .multiply(
          new DOMMatrix(
            `rotateX(${pose.rotateX}deg) rotateY(${pose.rotateY}deg) rotateZ(${pose.rotateZ}deg) translate(${-camera.target[0]}px, ${-camera.target[1]}px)`,
          ),
        )
    }

    const paddings = () => {
      const { padding, side } = latest.current
      const [top, right, bottom, left] = padding
      return {
        top,
        bottom,
        left: Math.max(left, nameRoom.left),
        right: Math.max(right, nameRoom.right) + side,
      }
    }

    /** Works out both poses. The open one fills the room there is, so nobody has to place it. */
    const findPoses = () => {
      const { perspective, minScale } = { ...lensDefaults, ...lens }
      const fit = Math.min(
        MAX_SCALE,
        Math.max(
          minScale,
          Math.min(width / lens.frame[0], height / lens.frame[1]),
        ),
      )
      const from: Pose = {
        perspective: perspective * fit,
        scale: camera.scale * fit,
        heightScale: 1,
        x: (width * (camera.at[0] - 50)) / 100,
        y: (height * (camera.at[1] - 50)) / 100,
        rotateX: camera.rotate[0],
        rotateY: camera.rotate[1],
        rotateZ: camera.rotate[2],
      }
      const to: Pose = {
        perspective: OPEN_PERSPECTIVE,
        scale: 1,
        heightScale: 1,
        x: 0,
        y: 0,
        rotateX: figure.rotate[0],
        rotateY: 0,
        rotateZ: figure.rotate[1],
      }
      const pad = paddings()
      const roomWidth = width - pad.left - pad.right
      const roomHeight = height - pad.top - pad.bottom
      const bounds = () => {
        const matrix = matrixOf(to)
        const points = plates.flatMap((plate) => {
          if (plate.leaves) return []
          const [x, y, w, h] = plate.box
          return [
            project(matrix, x, y, plate.height),
            project(matrix, x + w, y, plate.height),
            project(matrix, x + w, y + h, plate.height),
            project(matrix, x, y + h, plate.height),
          ]
        })
        const xs = points.map(([x]) => x)
        const ys = points.map(([, y]) => y)
        return {
          left: Math.min(...xs),
          top: Math.min(...ys),
          right: Math.max(...xs),
          bottom: Math.max(...ys),
        }
      }
      // Perspective bends the size, so it takes a few rounds to land.
      for (let round = 0; round < 5; round++) {
        const loose = bounds()
        const grow = Math.min(
          roomWidth / (loose.right - loose.left),
          roomHeight / (loose.bottom - loose.top),
          (figure.maxScale ?? 2.1) / to.scale,
        )
        to.scale *= grow
        to.heightScale = to.scale
        to.perspective = OPEN_PERSPECTIVE * to.scale
        to.x *= grow
        to.y *= grow
        const fitted = bounds()
        to.x += pad.left + roomWidth / 2 - (fitted.left + fitted.right) / 2
        to.y += pad.top + roomHeight / 2 - (fitted.top + fitted.bottom) / 2
      }
      return { from, to }
    }

    const poseAt = (t: number, { from, to }: { from: Pose; to: Pose }) =>
      matrixOf({
        perspective: 1 / mix(1 / from.perspective, 1 / to.perspective, t),
        scale: from.scale * (to.scale / from.scale) ** t,
        heightScale: mix(from.heightScale, to.heightScale, t),
        x: mix(from.x, to.x, t),
        y: mix(from.y, to.y, t),
        rotateX: mix(from.rotateX, to.rotateX + leanX.value, t),
        rotateY: mix(from.rotateY, 0, t),
        rotateZ: mix(from.rotateZ, to.rotateZ + leanZ.value, t),
      })

    /** Spreads the names on one side out, each as near its own plate as it can be. */
    const spreadNames = (
      side: Callout['side'],
      spots: Point[],
      tops: number[],
    ) => {
      const order = callouts
        .map((_, i) => i)
        .filter((i) => callouts[i]!.side === side)
        .sort((a, b) => spots[a]![1] - spots[b]![1])
      for (const [k, i] of order.entries()) {
        const least = k ? tops[order[k - 1]!]! + NAME_GAP : NAME_EDGE
        tops[i] = Math.max(spots[i]![1], least)
      }
      for (let k = order.length - 1; k >= 0; k--) {
        const next = order[k + 1]
        const most =
          next === undefined ? height - NAME_EDGE : tops[next]! - NAME_GAP
        tops[order[k]!] = Math.min(tops[order[k]!]!, most)
      }
    }

    const drawNames = (
      t: number,
      at: (plate: number, x: number, y: number) => Point,
    ) => {
      const spots = callouts.map(({ on, side }) => {
        const plate = indexOf.get(on)!
        const { box, radius = DEFAULT_RADIUS } = plates[plate]!
        const [x, y, w, h] = box
        // On the curve of the corner, not where its square would be.
        const inset = Math.min(radius, h / 2) * 0.29
        return side === 'left'
          ? at(plate, x + inset, y + inset)
          : at(plate, x + w - inset, y + h - inset)
      })
      const tops: number[] = []
      spreadNames('left', spots, tops)
      spreadNames('right', spots, tops)

      const pad = paddings()
      const opacity = `${clamp(t * 7 - 6)}`
      for (const [i, { side }] of callouts.entries()) {
        const [x, y] = spots[i]!
        const top = tops[i]!
        const left = side === 'left'
        const end = left
          ? Math.min(pad.left - 14, x - 10)
          : Math.max(width - pad.right + 14, x + 10)
        const bend = left
          ? Math.max(end, Math.min(x - 6, end + 26))
          : Math.min(end, Math.max(x + 6, end - 26))
        const [line, dot] = leadLines[i]!.children as unknown as SVGElement[]
        line!.setAttribute(
          'd',
          pathOf(
            [
              [x, y],
              [bend, top],
              [end, top],
            ],
            false,
          ),
        )
        dot!.setAttribute('cx', `${x}`)
        dot!.setAttribute('cy', `${y}`)
        leadLines[i]!.style.opacity = opacity
        names[i]!.style.opacity = opacity
        names[i]!.style.transform = left
          ? `translate(calc(-100% + ${end - 6}px), calc(-50% + ${top}px))`
          : `translate(${end + 6}px, calc(-50% + ${top}px))`
      }
    }

    const draw = () => {
      const t = clamp(opening.value)
      poses ??= findPoses()
      const matrix = poseAt(t, poses)
      const at = (plate: number, x: number, y: number, up = 0) =>
        project(matrix, x, y, heights[plate]!.value + rises[plate]!.value + up)
      const lines = clamp(t * 1.4 - 0.2)

      for (const [i, plate] of plates.entries()) {
        const [x, y] = plate.box
        const outline = outlines[i]!
        const face = faces[i]!
        const underside = undersides[i]!
        const edge = edges[i]!
        const [foot, posts, body, fill] =
          underside.children as unknown as SVGPathElement[]

        face.style.transform = matrix
          .multiply(
            new DOMMatrix().translateSelf(
              x,
              y,
              heights[i]!.value + rises[i]!.value,
            ),
          )
          .toString()
        const top = pathOf(outline.map((point) => at(i, ...point)))
        fill!.setAttribute('d', top)
        edge.setAttribute('d', top)
        body!.setAttribute(
          'd',
          pathOf(outline.map((point) => at(i, ...point, -4 * t))),
        )
        const base = plate.on === null ? undefined : indexOf.get(plate.on)
        if (base !== undefined) {
          foot!.setAttribute(
            'd',
            pathOf(outline.map((point) => at(base, ...point))),
          )
          posts!.setAttribute(
            'd',
            POST_POINTS.map((k) => {
              const point = outline[k]!
              return pathOf(
                [at(base, ...point), at(i, ...point, -4 * t)],
                false,
              )
            }).join(''),
          )
        }

        const appears = !plate.node
        let shown = 1
        if (plate.leaves) shown = clamp(1 - t * 2.4)
        else if (appears) shown = lines
        let filled = lines
        if (plate.leaves || (plate.outline && !plate.solid)) filled = 0
        else if (plate.solid && !appears) filled = 1
        const drawn = `${plate.leaves ? 0 : lines}`
        underside.style.setProperty('--line-opacity', drawn)
        edge.style.opacity = drawn
        fill!.style.opacity = `${filled}`
        body!.style.opacity = `${filled}`
        face.style.setProperty('--shown', `${shown}`)
        face.style.visibility = shown ? '' : 'hidden'
      }

      for (const [i, thread] of threads.entries()) {
        const points = thread.map(([id, x, y]) => at(indexOf.get(id)!, x, y))
        threadLines[i]!.setAttribute('d', pathOf(points, false))
        threadLines[i]!.style.opacity = `${clamp(t * 2 - 1)}`
      }
      if (showNames) drawNames(t, at)
      el.style.visibility = 'visible'
    }

    /** Points every spring at where it should end up now. */
    const aim = () => {
      const { open, active, reduced } = latest.current
      if (open !== wasOpen) {
        wasOpen = open
        opening.target = open ? 1 : 0
        for (const [i, plate] of plates.entries()) {
          const turn = open ? i : plates.length - 1 - i
          heights[i]!.target = open ? plate.height : plate.closedHeight
          heights[i]!.delay = turn * 0.045 + (open ? 0.22 : 0)
        }
      }
      const pointedAt =
        active === null || !open ? undefined : callouts[active]!.on
      for (const [i, plate] of plates.entries()) {
        rises[i]!.target = plate.id === pointedAt && !plate.yours ? 9 : 0
      }
      if (reduced) {
        for (const s of [...heights, ...rises, opening]) {
          s.value = s.target
          s.velocity = 0
          s.delay = 0
        }
      }
    }

    const frame = (now: number) => {
      const seconds = Math.min(0.032, (now - lastFrame) / 1000 || 0.016)
      lastFrame = now
      let moving = false
      const step = (s: Spring, stiffness: number, damping: number) => {
        moving = stepSpring(s, seconds, stiffness, damping) || moving
      }
      for (const s of [...heights, ...rises]) step(s, 74, 16.5)
      step(opening, 26, 10.2)
      step(leanZ, 60, 16)
      step(leanX, 60, 16)
      draw()
      raf = moving && onScreen ? requestAnimationFrame(frame) : 0
    }
    wake.current = () => {
      aim()
      if (raf || !width) return
      lastFrame = performance.now()
      raf = requestAnimationFrame(frame)
    }

    const measureNames = () => {
      const widest = (side: Callout['side']) =>
        Math.max(
          0,
          ...callouts.map((callout, i) =>
            callout.side === side && names[i] ? names[i]!.offsetWidth + 40 : 0,
          ),
        )
      nameRoom = { left: widest('left'), right: widest('right') }
      poses = null
    }
    document.fonts?.ready.then(() => {
      measureNames()
      if (width) draw()
    })
    const resizes = new ResizeObserver(() => {
      measureNames()
      width = el.clientWidth
      height = el.clientHeight
      if (width && height) {
        aim()
        draw()
      }
    })
    resizes.observe(el)
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry!.isIntersecting
      if (onScreen) wake.current()
    })
    visibility.observe(el)

    const host = el.parentElement!
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || latest.current.reduced) return
      const rect = el.getBoundingClientRect()
      leanZ.target = ((event.clientX - rect.left) / rect.width - 0.5) * -9
      leanX.target = ((event.clientY - rect.top) / rect.height - 0.5) * -7
      wake.current()
    }
    const onPointerLeave = () => {
      leanX.target = 0
      leanZ.target = 0
      wake.current()
    }
    host.addEventListener('pointermove', onPointerMove)
    host.addEventListener('pointerleave', onPointerLeave)
    return () => {
      cancelAnimationFrame(raf)
      raf = 0
      resizes.disconnect()
      visibility.disconnect()
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [figure, showNames])

  // biome-ignore lint/correctness/useExhaustiveDependencies: each of these moves the drawing
  useEffect(() => {
    wake.current()
  }, [active, open, padding.join(), side, figure])

  const pointedAt = active === null || !open ? null : callouts[active]!.on
  const canvas =
    'pointer-events-none absolute inset-0 size-full overflow-visible'
  return (
    <div
      ref={root}
      data-pointing={pointedAt !== null || undefined}
      className="exploded-view absolute inset-0 select-none"
      style={{ visibility: 'hidden' }}
    >
      <div role="img" aria-label={figure.label} className="absolute inset-0">
        {plates.map(
          ({ id, yours, solid, box, radius = DEFAULT_RADIUS, node, view }) => (
            <div key={id} aria-hidden="true" className="contents">
              <svg className={canvas} aria-hidden="true">
                <g data-underside="" data-yours={yours || undefined}>
                  <path className="foot" />
                  <path className="post" />
                  <path className="body" />
                  <path className="face" />
                </g>
              </svg>
              <div
                data-face=""
                inert
                data-on={pointedAt === id || undefined}
                data-solid={(solid && !yours) || undefined}
                className="ship plate absolute left-0 top-0 text-left"
                style={{
                  width: box[2],
                  height: box[3],
                  borderRadius: radius,
                  zIndex: 0,
                }}
              >
                {node ? <Copied node={node} /> : view}
              </div>
              <svg className={canvas} aria-hidden="true">
                <path
                  data-edge=""
                  data-on={pointedAt === id || undefined}
                  data-yours={yours || undefined}
                  className="edge"
                />
              </svg>
            </div>
          ),
        )}
        <svg className={canvas} aria-hidden="true">
          {threads.map((thread) => (
            <path key={thread.join()} data-thread="" className="thread" />
          ))}
        </svg>
      </div>
      <div
        aria-hidden="true"
        className="grain pointer-events-none absolute inset-0"
      />
      {showNames && (
        <>
          <svg className={canvas} aria-hidden="true">
            {callouts.map(({ name }, i) => (
              <g
                key={name}
                data-lead-line=""
                data-on={(open && i === active) || undefined}
                className="lead-line"
              >
                <path />
                <circle r="2.5" />
              </g>
            ))}
          </svg>
          {callouts.map((callout, i) => (
            <button
              key={callout.name}
              type="button"
              data-name=""
              tabIndex={open ? 0 : -1}
              aria-pressed={i === active}
              title={callout.does}
              onClick={() => onPick(i)}
              onPointerEnter={(event) =>
                event.pointerType === 'mouse' && onPick(i)
              }
              data-on={(open && i === active) || undefined}
              className="callout-name absolute left-0 top-0 whitespace-nowrap py-1 font-mono text-[12.5px] leading-[1.3]"
            >
              <CalloutName callout={callout} />
            </button>
          ))}
        </>
      )}
    </div>
  )
}
