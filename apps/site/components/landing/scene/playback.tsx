'use client'

import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { cn } from '@/lib/utils'
import type { BaseState, Beat } from './types'
import { useReducedMotion } from './use-media'

const Paused = createContext<{ paused: boolean; toggle: () => void }>({
  paused: false,
  toggle: () => {},
})

/** One pause button stops every picture inside it. */
export function Pausable({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  const [paused, setPaused] = useState(false)
  const value = useMemo(
    () => ({ paused, toggle: () => setPaused((p) => !p) }),
    [paused],
  )
  return (
    <Paused value={value}>
      <div className={className} data-paused={paused || undefined}>
        {children}
      </div>
    </Paused>
  )
}
export const usePaused = () => use(Paused)

export function PauseButton({ className }: { className?: string }) {
  const { paused, toggle } = usePaused()
  const reduced = useReducedMotion()
  if (reduced) return null
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={paused ? 'Play animations' : 'Pause animations'}
      className={cn(
        'press absolute z-20 grid size-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm after:absolute after:-inset-1.5',
        className,
      )}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="currentColor"
        aria-hidden="true"
      >
        {paused ? (
          <path d="M3 1.6v8.8L10.4 6 3 1.6Z" />
        ) : (
          <path d="M2.5 1.5h2.4v9H2.5zM7.1 1.5h2.4v9H7.1z" />
        )}
      </svg>
    </button>
  )
}

/** On screen: `amount` of it is showing, or it fills half the window. */
export function useInView(amount = 0.35) {
  const ref = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(
      ([entry]) =>
        setInView(
          entry!.isIntersecting &&
            (entry!.intersectionRatio >= amount ||
              entry!.intersectionRect.height > innerHeight * 0.5),
        ),
      { threshold: [0, 0.1, 0.2, amount, 0.6, 0.9] },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [amount])
  return [ref, inView] as const
}

/** Whether a picture should move now: on screen, not paused, and motion allowed. */
export function usePlaying(inView: boolean) {
  const { paused } = usePaused()
  const reduced = useReducedMotion()
  return inView && !paused && !reduced
}

type BeatOptions = {
  active: boolean
  /** Stay on the current beat while inactive, instead of going back to rest. */
  hold: boolean
  restAt: number
  loop?: boolean
  onEnd?: () => void
}

/** Plays beats in order. While idle it rests on `restAt`, the beat that shows the most. */
export function useBeats(
  initial: BaseState,
  beats: Beat<BaseState>[],
  { active, hold, restAt, loop = true, onEnd }: BeatOptions,
) {
  const states = useMemo(() => {
    const all: BaseState[] = [initial]
    for (const [, patch] of beats) {
      all.push({ ...all.at(-1)!, press: false, keys: null, ...patch })
    }
    return all
  }, [initial, beats])
  const [index, setIndex] = useState<number | null>(null)

  // New beats start over, before anything reads them at the old index.
  const [lastBeats, setLastBeats] = useState(beats)
  if (lastBeats !== beats) {
    setLastBeats(beats)
    setIndex(active ? 0 : null)
  }

  const latestOnEnd = useRef(onEnd)
  latestOnEnd.current = onEnd

  useEffect(() => {
    if (active) setIndex((i) => i ?? 0)
    else if (!hold) setIndex(null)
  }, [active, hold])

  useEffect(() => {
    if (!active) return
    const current = index ?? 0
    const wait = current === 0 ? 700 : beats[current - 1]![0]
    const timer = setTimeout(() => {
      if (current + 1 < states.length) {
        setIndex(current + 1)
        return
      }
      latestOnEnd.current?.()
      if (loop) setIndex(0)
    }, wait)
    return () => clearTimeout(timer)
  }, [active, index, beats, states, loop])

  return {
    state: states[Math.min(index ?? restAt, states.length - 1)]!,
    seek: setIndex,
  }
}
