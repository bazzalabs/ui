'use client'

import type { BreadcrumbNode } from '@bazza-ui/react/dropdown-menu'
import { ChevronRightIcon } from 'lucide-react'
import * as React from 'react'
import { Fragment, useCallback, useMemo } from 'react'
import { cn } from '@/lib/utils'

export function mergeRefs<T>(
  ...refs: (React.Ref<T> | undefined)[]
): React.RefCallback<T> {
  return (value) => {
    refs.forEach((ref) => {
      if (typeof ref === 'function') {
        ref(value)
      } else if (ref) {
        ref.current = value
      }
    })
  }
}

/** Joins our classes with a part's `className`, which can be a function of the part's state. */
export function withClassName<State>(
  classes: string | string[],
  className: string | ((state: State) => string | undefined) | undefined,
) {
  return (state: State) =>
    cn(classes, typeof className === 'function' ? className(state) : className)
}

// Triangle Right Icon (for submenu indicators)
export const TriangleRightIcon = ({
  ...props
}: React.HTMLAttributes<SVGSVGElement>) => {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path d="M6 11L6 4L10.5 7.5L6 11Z" fill="currentColor" />
    </svg>
  )
}

// Braille-style morphing spinner (loading -> success)
type BrailleMorphMode = 'loading' | 'success'

type BrailleGridCell = {
  row: number
  col: number
}

type BraillePoint = {
  x: number
  y: number
}

const toBrailleCellKey = (cell: BrailleGridCell) => `${cell.row}:${cell.col}`

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

function createDiamondGridCells(
  rows: number,
  cols: number,
  radius: number,
): BrailleGridCell[] {
  const centerRow = Math.floor(rows / 2)
  const centerCol = Math.floor(cols / 2)
  const cells: BrailleGridCell[] = []

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const distance = Math.abs(row - centerRow) + Math.abs(col - centerCol)

      if (distance <= radius) {
        cells.push({ row, col })
      }
    }
  }

  return cells
}

function createDiamondLoadingPath(
  rows: number,
  cols: number,
  radius: number,
): BrailleGridCell[] {
  const centerRow = Math.floor(rows / 2)
  const centerCol = Math.floor(cols / 2)

  const ring = createDiamondGridCells(rows, cols, radius).filter((cell) => {
    const distance =
      Math.abs(cell.row - centerRow) + Math.abs(cell.col - centerCol)

    return distance === radius
  })

  if (ring.length === 0) {
    return []
  }

  const sortedByAngle = [...ring].sort((a, b) => {
    const aAngle = Math.atan2(a.row - centerRow, a.col - centerCol)
    const bAngle = Math.atan2(b.row - centerRow, b.col - centerCol)
    return aAngle - bAngle
  })

  const startIndex = sortedByAngle.findIndex((cell) => {
    return cell.col === centerCol - radius && cell.row === centerRow
  })

  if (startIndex === -1) {
    return sortedByAngle
  }

  return [
    ...sortedByAngle.slice(startIndex),
    ...sortedByAngle.slice(0, startIndex),
  ]
}

function sampleLinePoints(
  from: BraillePoint,
  to: BraillePoint,
  count: number,
  includeStart: boolean,
): BraillePoint[] {
  const safeCount = Math.max(2, count)
  const points: BraillePoint[] = []

  for (let i = 0; i < safeCount; i += 1) {
    if (!includeStart && i === 0) {
      continue
    }

    const t = i / (safeCount - 1)
    points.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    })
  }

  return points
}

export interface BrailleMorphSpinnerProps
  extends React.SVGProps<SVGSVGElement> {
  mode?: BrailleMorphMode
  rows?: number
  cols?: number
  gridRadius?: number
  dotSize?: number
  gap?: number
  loadingDotSize?: number
  successDotSize?: number
  loadingTrailLength?: number
  loadingFrameDurationMs?: number
  successFadeDurationMs?: number
  rotateDurationMs?: number
  successDrawDurationMs?: number
  successDrawStaggerMs?: number
  checkShortArm?: number
  checkLongArm?: number
  checkPivotRow?: number
  checkPivotCol?: number
}

export const BrailleMorphSpinner = ({
  className,
  mode = 'loading',
  rows = 7,
  cols = 7,
  gridRadius,
  dotSize = 7,
  gap = 8,
  loadingDotSize = 9,
  successDotSize = 10,
  loadingTrailLength = 5,
  loadingFrameDurationMs = 80,
  successFadeDurationMs = 180,
  rotateDurationMs = 240,
  successDrawDurationMs = 260,
  successDrawStaggerMs = 70,
  checkShortArm = 3,
  checkLongArm = 4,
  checkPivotRow,
  checkPivotCol,
  ...props
}: BrailleMorphSpinnerProps) => {
  const [loadingFrame, setLoadingFrame] = React.useState(0)
  const [successPhase, setSuccessPhase] = React.useState<
    'idle' | 'fading' | 'drawing'
  >(() => (mode === 'success' ? 'drawing' : 'idle'))
  const previousModeRef = React.useRef<BrailleMorphMode>(mode)

  const safeRows = Math.max(3, rows)
  const safeCols = Math.max(3, cols)
  const resolvedRadius = clamp(
    gridRadius ?? Math.floor(Math.min(safeRows, safeCols) / 2),
    1,
    Math.floor(Math.min(safeRows, safeCols) / 2),
  )

  const centerRow = Math.floor(safeRows / 2)
  const centerCol = Math.floor(safeCols / 2)

  const resolvedPivotRow = clamp(
    checkPivotRow ?? Math.min(safeRows - 1, centerRow + 2),
    0,
    safeRows - 1,
  )
  const resolvedPivotCol = clamp(checkPivotCol ?? centerCol, 0, safeCols - 1)

  const step = dotSize + gap
  const maxDotSize = Math.max(dotSize, loadingDotSize, successDotSize)
  const padding = Math.ceil(maxDotSize / 2) + 1
  const viewWidth = padding * 2 + step * (safeCols - 1)
  const viewHeight = padding * 2 + step * (safeRows - 1)

  const getRectProps = useCallback(
    (size: number, cell: BrailleGridCell) => {
      const centerX = padding + cell.col * step
      const centerY = padding + cell.row * step

      return {
        x: centerX - size / 2,
        y: centerY - size / 2,
        width: size,
        height: size,
      }
    },
    [padding, step],
  )

  const getPointRectProps = useCallback((size: number, point: BraillePoint) => {
    return {
      x: point.x - size / 2,
      y: point.y - size / 2,
      width: size,
      height: size,
    }
  }, [])

  const baseCells = useMemo(() => {
    return createDiamondGridCells(safeRows, safeCols, resolvedRadius)
  }, [safeRows, safeCols, resolvedRadius])

  const loadingPath = useMemo(() => {
    return createDiamondLoadingPath(safeRows, safeCols, resolvedRadius)
  }, [safeRows, safeCols, resolvedRadius])

  const checkPivotPoint = useMemo(() => {
    const xOffset = step * 0.25

    return {
      x: clamp(
        padding + resolvedPivotCol * step - xOffset,
        padding,
        viewWidth - padding,
      ),
      y: padding + resolvedPivotRow * step,
    }
  }, [padding, resolvedPivotCol, resolvedPivotRow, step, viewWidth])

  const successPoints = useMemo(() => {
    const start: BraillePoint = {
      x: clamp(checkPivotPoint.x - step * 1.35, padding, viewWidth - padding),
      y: clamp(checkPivotPoint.y - step * 1.2, padding, viewHeight - padding),
    }
    const end: BraillePoint = {
      x: clamp(checkPivotPoint.x + step * 2.7, padding, viewWidth - padding),
      y: clamp(checkPivotPoint.y - step * 3.6, padding, viewHeight - padding),
    }

    const shortArmPointCount = Math.max(2, checkShortArm)
    const longArmPointCount = Math.max(3, checkLongArm + 1)

    return [
      ...sampleLinePoints(start, checkPivotPoint, shortArmPointCount, true),
      ...sampleLinePoints(checkPivotPoint, end, longArmPointCount, false),
    ]
  }, [
    checkPivotPoint,
    step,
    padding,
    viewWidth,
    viewHeight,
    checkShortArm,
    checkLongArm,
  ])

  const loadingTrailByKey = useMemo(() => {
    const byKey = new Map<string, number>()

    if (loadingPath.length === 0) {
      return byKey
    }

    const pathLength = loadingPath.length
    const trailLength = clamp(loadingTrailLength, 1, pathLength)

    for (let trailIndex = 0; trailIndex < trailLength; trailIndex += 1) {
      const pathIndex =
        (loadingFrame - trailIndex + pathLength * 8) % pathLength
      const cell = loadingPath[pathIndex]
      const opacity = 1 - trailIndex / (trailLength + 1)

      if (!cell) {
        continue
      }

      byKey.set(toBrailleCellKey(cell), opacity)
    }

    return byKey
  }, [loadingPath, loadingFrame, loadingTrailLength])

  React.useEffect(() => {
    if (mode !== 'loading' || loadingPath.length === 0) {
      return
    }

    const intervalId = window.setInterval(() => {
      setLoadingFrame((frame) => (frame + 1) % loadingPath.length)
    }, loadingFrameDurationMs)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [mode, loadingPath, loadingFrameDurationMs])

  React.useEffect(() => {
    if (mode === previousModeRef.current) {
      return
    }

    if (mode === 'success') {
      setSuccessPhase('fading')

      const timeoutId = window.setTimeout(() => {
        setSuccessPhase('drawing')
      }, successFadeDurationMs)

      previousModeRef.current = mode

      return () => {
        window.clearTimeout(timeoutId)
      }
    }

    setSuccessPhase('idle')
    previousModeRef.current = mode
  }, [mode, successFadeDurationMs])

  return (
    <svg
      className={cn('fill-current size-6', className)}
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <style>
        {`
          @keyframes braille-grid-to-square {
            0% {
              transform: rotate(0deg);
            }
            100% {
              transform: rotate(45deg);
            }
          }

          @keyframes braille-loading-fade-out {
            0% {
              opacity: var(--from-opacity, 1);
            }
            100% {
              opacity: 0;
            }
          }

          @keyframes braille-check-in {
            0% {
              opacity: 0;
              transform: scale(0.4);
            }
            60% {
              opacity: 1;
              transform: scale(1.12);
            }
            100% {
              opacity: 1;
              transform: scale(1);
            }
          }
        `}
      </style>

      <g
        key={mode === 'success' ? 'success' : 'loading'}
        style={
          mode === 'success' && successPhase === 'drawing'
            ? {
                transformBox: 'fill-box',
                transformOrigin: 'center',
                animation: `braille-grid-to-square ${rotateDurationMs}ms cubic-bezier(.2,.8,.3,1) forwards`,
              }
            : undefined
        }
      >
        {baseCells.map((cell) => (
          <rect
            key={`bg-${toBrailleCellKey(cell)}`}
            className="fill-current/20"
            {...getRectProps(dotSize, cell)}
          />
        ))}

        {mode === 'loading' &&
          baseCells.map((cell) => {
            const opacity = loadingTrailByKey.get(toBrailleCellKey(cell))

            if (opacity === undefined) {
              return null
            }

            return (
              <rect
                key={`loading-${toBrailleCellKey(cell)}`}
                {...getRectProps(loadingDotSize, cell)}
                style={{ opacity }}
              />
            )
          })}

        {mode === 'success' &&
          successPhase === 'fading' &&
          baseCells.map((cell) => {
            const opacity = loadingTrailByKey.get(toBrailleCellKey(cell))

            if (opacity === undefined) {
              return null
            }

            return (
              <rect
                key={`fade-${toBrailleCellKey(cell)}`}
                {...getRectProps(loadingDotSize, cell)}
                style={{
                  opacity,
                  ['--from-opacity' as string]: opacity,
                  animation: `braille-loading-fade-out ${successFadeDurationMs}ms ease-out forwards`,
                }}
              />
            )
          })}
      </g>

      {mode === 'success' &&
        successPhase === 'drawing' &&
        successPoints.map((point, index) => (
          <rect
            key={`success-${point.x.toFixed(2)}-${point.y.toFixed(2)}`}
            {...getPointRectProps(successDotSize, point)}
            style={{
              opacity: 0,
              transformBox: 'fill-box',
              transformOrigin: 'center',
              animation: `braille-check-in ${successDrawDurationMs}ms cubic-bezier(.2,.8,.3,1) forwards`,
              animationDelay: `${rotateDurationMs + index * successDrawStaggerMs}ms`,
            }}
          />
        ))}
    </svg>
  )
}

export const DiamondSpinner = ({
  className,
  ...props
}: Omit<React.SVGProps<SVGSVGElement>, 'mode'>) => {
  return <BrailleMorphSpinner className={className} {...props} mode="loading" />
}

export const DiamondCheckmark = ({
  className,
  ...props
}: Omit<React.SVGProps<SVGSVGElement>, 'mode'>) => {
  return <BrailleMorphSpinner className={className} {...props} mode="success" />
}

// Label with Breadcrumbs (for search results showing path)
export const LabelWithBreadcrumbs = ({
  label,
  breadcrumbs,
  classNames,
}: {
  label: React.ReactNode
  breadcrumbs?: BreadcrumbNode[]
  classNames?: {
    label?: string
    breadcrumb?: string
    separator?: string
  }
}) => (
  // data-measuring:w-max not-data-measuring:w-[min(500px,max(var(--row-width),200px))]

  <div className="flex items-center gap-1 truncate ">
    {breadcrumbs?.map((crumb) => (
      <Fragment key={crumb.id ?? crumb.value}>
        <span
          className={cn(
            'text-muted-foreground not-data-measuring:truncate data-measuring:w-max',
            classNames?.breadcrumb,
          )}
        >
          {crumb.value}
        </span>
        <ChevronRightIcon
          className={cn(
            'size-3 text-muted-foreground/75 stroke-[2.5px] shrink-0',
            classNames?.separator,
          )}
        />
      </Fragment>
    ))}
    <span
      className={cn(
        'not-data-measuring:truncate data-measuring:w-max',
        'text-primary/90 group-data-[highlighted]/row:text-primary',
        classNames?.label,
      )}
    >
      {label}
    </span>
  </div>
)

/**
 * Inline tree connector, matching Linear's team picker. Rendered as the first
 * in-flow child of a `TreeItem`: its width provides the indentation (one level
 * per unit) and it draws the rails/hook in its own box — no absolute overlay
 * across the row. The vertical rail is full-height for a middle child (so
 * siblings connect) or stops at center for the last child; the elbow into the
 * row is a filled curved path rather than a square `border` corner.
 */
export function TreeConnector({
  tree,
  className,
}: {
  tree: {
    depth: number
    hasChildren: boolean
    isLastChild: boolean
    ancestorsLast: boolean[]
    header: boolean
  }
  className?: string
}) {
  // x-position of the rail for a given depth level, within this connector box.
  const railX = (level: number) => `calc(${level - 1} * 1rem + 0.5rem)`

  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative shrink-0 self-stretch text-neutral-300/75 dark:text-neutral-700',
        className,
      )}
      style={{ width: `calc(${tree.depth} * 1rem)` }}
    >
      {/* Pass-through rails for ancestors that still have siblings below. */}
      {tree.ancestorsLast.map((isLast, level) =>
        level > 0 && !isLast ? (
          <span
            key={`rail-${tree.ancestorsLast.slice(0, level + 1).join('-')}`}
            className="absolute top-0 bottom-0 w-px bg-current"
            style={{ left: railX(level) }}
          />
        ) : null,
      )}

      {/* This row's own vertical rail. Middle children run full height so
          siblings connect; the last child stops where the hook's curve begins
          (hook is 9px tall, bottom at center) so the straight line doesn't
          overshoot past the corner. */}
      <span
        className="absolute top-0 w-px bg-current"
        style={{
          left: railX(tree.depth),
          bottom: tree.isLastChild ? 'calc(50% + 9px)' : 0,
        }}
      />

      {/* Curved elbow from the rail into the row (Linear's hook path). */}
      <svg
        width="10"
        height="9"
        viewBox="0 0 10 9"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
        className="absolute bottom-1/2"
        style={{ left: railX(tree.depth) }}
      >
        <path d="M0 0h1v1c0 2.5 2.212 3.546 2.212 3.546L9.737 8.06c.568.306.094 1.186-.474.88l-6.48-3.488S0 4 0 1V0Z" />
      </svg>
    </span>
  )
}
