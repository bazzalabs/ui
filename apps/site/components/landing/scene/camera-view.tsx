'use client'

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { type Camera, type Lens, lensDefaults, MAX_SCALE } from './types'
import { useReducedMotion } from './use-media'

/** Rings of blur, each further out and stronger: how far from the focus, then px. */
const blurRings = [
  [1, 1],
  [1.22, 2.5],
  [1.5, 5],
  [1.9, 9],
] as const
/** Small tiles get by with fewer. */
const fewBlurRings = [
  [1.1, 2],
  [1.65, 6.5],
] as const

/** A live interface seen through a camera: tilted, with a focus, grain, and a floor that runs into the tile's colour. */
export function CameraView({
  camera,
  lens,
  label,
  live,
  children,
}: {
  camera: Camera
  lens: Lens
  label: string
  live: boolean
  children: ReactNode
}) {
  const { size, frame, minScale, perspective, lift, blur } = {
    ...lensDefaults,
    ...lens,
  }
  const ref = useRef<HTMLDivElement>(null)
  /** How the tile compares to the frame. 0 until it's been measured. */
  const [fit, setFit] = useState(0)
  const [still, setStill] = useState(true)
  const reduced = useReducedMotion()

  const [frameWidth, frameHeight] = frame
  useLayoutEffect(() => {
    const el = ref.current!
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = el
      const scale = Math.min(width / frameWidth, height / frameHeight)
      setFit(
        width && height ? Math.min(MAX_SCALE, Math.max(minScale, scale)) : 0,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [frameWidth, frameHeight, minScale])

  // The first size is a measurement, not a move.
  const measured = fit > 0
  useEffect(() => {
    if (!measured) return
    const timer = setTimeout(() => setStill(false), 60)
    return () => clearTimeout(timer)
  }, [measured])

  const {
    target,
    at,
    atSmall = at,
    rotate: [rotateX, rotateY, rotateZ],
    scale,
    focus,
    light = '28% 12%',
  } = camera
  const [x, y] = fit === minScale ? atSmall : at
  const transition = still ? 'none' : undefined

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      className="absolute inset-0 select-none overflow-hidden"
      style={{
        clipPath: 'inset(0 0 1px)',
        background: `linear-gradient(transparent var(--floor-leaves), var(--tile) 97%), radial-gradient(120% 110% at ${light}, var(--shot-a), var(--shot-b))`,
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          perspective: perspective * fit || perspective,
          perspectiveOrigin: '50% 50%',
        }}
      >
        <div
          className="camera-move absolute size-0"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            transformStyle: 'preserve-3d',
            visibility: measured ? 'visible' : 'hidden',
            transition,
            transform: `scale(${scale * fit}) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
          }}
        >
          <div
            className="camera-move absolute left-0 top-0"
            style={{
              transformStyle: 'preserve-3d',
              transform: `translate(${-target[0]}px, ${-target[1]}px)`,
            }}
          >
            <div
              inert
              aria-hidden="true"
              className="ship scene-root absolute left-0 top-0 text-left"
              style={
                {
                  width: size[0],
                  height: size[1],
                  '--lift': `${lift}px`,
                } as CSSProperties
              }
            >
              {children}
            </div>
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="lens-blur pointer-events-none absolute inset-0"
        style={
          {
            '--focus-x': `${focus[0]}%`,
            '--focus-y': `${focus[1]}%`,
            '--focus-rx': `${focus[2] * fit}px`,
            '--focus-ry': `${focus[3] * fit}px`,
            transition,
          } as CSSProperties
        }
      >
        {(frameWidth < 700 ? fewBlurRings : blurRings).map(([reach, px]) => (
          <i
            key={reach}
            style={
              { '--reach': reach, '--blur': `${px * blur}px` } as CSSProperties
            }
          />
        ))}
      </div>
      <div
        aria-hidden="true"
        data-live={(live && !reduced) || undefined}
        className="grain pointer-events-none absolute inset-0"
      />
      <div
        className="absolute inset-x-0 -bottom-px h-1/4"
        style={{
          background: 'linear-gradient(transparent, var(--tile) 96%)',
        }}
      />
    </div>
  )
}
