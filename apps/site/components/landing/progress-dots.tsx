'use client'

/* As in the registry's dropdown menu: a diamond of dots with a trail running round it, which turns into a tick. */
import { useEffect, useRef, useState } from 'react'
import { usePaused } from './scene/playback'

type Point = [x: number, y: number]
const GRID = 7
const STEP = 15
const PADDING = 6
const SIZE = PADDING * 2 + STEP * (GRID - 1)
const CENTER = 3

const at = (cell: number) => PADDING + cell * STEP

/** Every dot of the diamond. */
const diamond: Point[] = []
for (let row = 0; row < GRID; row++) {
  for (let column = 0; column < GRID; column++) {
    if (Math.abs(row - CENTER) + Math.abs(column - CENTER) <= CENTER) {
      diamond.push([at(column), at(row)])
    }
  }
}

/** Its edge, clockwise from the left: column, row. */
const edge = (
  [
    [0, 3],
    [1, 2],
    [2, 1],
    [3, 0],
    [4, 1],
    [5, 2],
    [6, 3],
    [5, 4],
    [4, 5],
    [3, 6],
    [2, 5],
    [1, 4],
  ] as const
).map(([column, row]): Point => [at(column), at(row)])

/** The tick: down the short arm, then up the long one. */
const tick: Point[] = [
  [27, 63],
  [37.125, 72],
  [47.25, 81],
  [57.375, 67.5],
  [67.5, 54],
  [77.625, 40.5],
  [87.75, 27],
]

const TRAIL = 5
const TRAIL_STEP_MS = 80
const FADE_MS = 180
const TURN_MS = 240
const DRAW_MS = 260
const DRAW_STAGGER_MS = 70

const Dot = ({
  point: [x, y],
  size,
  ...props
}: {
  point: Point
  size: number
} & React.SVGProps<SVGRectElement>) => (
  <rect
    x={x - size / 2}
    y={y - size / 2}
    width={size}
    height={size}
    {...props}
  />
)

export function ProgressDots({ done }: { done: boolean }) {
  const { paused } = usePaused()
  const [head, setHead] = useState(0)
  /** Once it's done, the trail fades before the tick is drawn. */
  const [drawn, setDrawn] = useState(done)
  const wasDone = useRef(done)

  useEffect(() => {
    if (done || paused) return
    const timer = setInterval(
      () => setHead((i) => (i + 1) % edge.length),
      TRAIL_STEP_MS,
    )
    return () => clearInterval(timer)
  }, [done, paused])

  useEffect(() => {
    if (done === wasDone.current) return
    if (!done) {
      wasDone.current = done
      setDrawn(false)
      return
    }
    const timer = setTimeout(() => {
      wasDone.current = done
      setDrawn(true)
    }, FADE_MS)
    return () => clearTimeout(timer)
  }, [done])

  const drawing = done && drawn
  return (
    <svg
      className="size-4 fill-current"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      aria-hidden="true"
    >
      <g
        key={done ? 'done' : 'loading'}
        className={drawing ? 'progress-turn' : undefined}
        style={{ animationDuration: `${TURN_MS}ms` }}
      >
        {diamond.map((point) => (
          <Dot
            key={point.join()}
            className="fill-current/20"
            point={point}
            size={7}
          />
        ))}
        {!drawing &&
          Array.from({ length: TRAIL }, (_, i) => {
            const point = edge[(head - i + edge.length) % edge.length]!
            return (
              <Dot
                key={point.join()}
                point={point}
                size={9}
                className={done ? 'progress-fade' : undefined}
                style={{
                  opacity: 1 - i / (TRAIL + 1),
                  animationDuration: `${FADE_MS}ms`,
                }}
              />
            )
          })}
      </g>
      {drawing &&
        tick.map((point, i) => (
          <Dot
            key={point.join()}
            point={point}
            size={10}
            className="progress-tick"
            style={{
              opacity: 0,
              animationDuration: `${DRAW_MS}ms`,
              animationDelay: `${TURN_MS + i * DRAW_STAGGER_MS}ms`,
            }}
          />
        ))}
    </svg>
  )
}
