'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useBeats, useInView, usePaused, usePlaying } from '../scene/playback'
import { useReducedMotion } from '../scene/use-media'
import { cutScene, isSettled } from './cut-scene'
import type { Figure, TakeApart } from './types'

/** The scene plays, is cut into plates, stands open while each part is named, then closes and starts again. */
type Phase = 'playing' | 'cutting' | 'open' | 'closing' | 'returning'

/** The last beat stays at least this long before the picture comes apart. */
const LAST_BEAT_MS = 1500
/** How often to look whether everything has stopped moving, and how many times before cutting anyway. */
const SETTLE_MS = 60
const SETTLE_TRIES = 25

/** Plays a picture, takes it apart, points to each part, puts it back, and starts again. Asked for, it stays apart; and once someone picks a part, it stays on that. */
export function useTakeApart({ scene, plan }: TakeApart, amount?: number) {
  const [ref, inView] = useInView(amount)
  const { paused } = usePaused()
  const live = usePlaying(inView)
  const reduced = useReducedMotion()
  /** Whether to go from part to part. That's words, so it's fine with reduced motion. */
  const naming = live || (reduced && inView)
  const [phase, setPhase] = useState<Phase>('playing')
  const [figure, setFigure] = useState<Figure | null>(null)
  /** The callout being pointed at. */
  const [active, setActive] = useState<number | null>(null)
  const [askedFor, setAskedFor] = useState(false)
  const [picked, setPicked] = useState(false)

  const [beats] = useState(() =>
    scene.beats.map(([hold, patch], i): (typeof scene.beats)[number] => [
      i === scene.beats.length - 1 ? Math.max(hold, LAST_BEAT_MS) : hold,
      patch,
    ]),
  )
  const { state, seek } = useBeats(scene.initial, beats, {
    active: live && phase === 'playing',
    hold: paused || phase !== 'playing',
    loop: false,
    restAt: beats.length,
    onEnd: () => setPhase('cutting'),
  })

  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    if (phase === 'cutting') return () => clearTimeout(settleTimer.current)
  }, [phase])
  const cut = useCallback(
    (triesLeft = SETTLE_TRIES, last = new Map<string, string>()) => {
      const root = ref.current?.querySelector<HTMLElement>('.scene-root')
      if (!root) return
      if (triesLeft && !isSettled(root, plan, last)) {
        settleTimer.current = setTimeout(
          () => cut(triesLeft - 1, last),
          SETTLE_MS,
        )
        return
      }
      setFigure(cutScene(root, plan, scene.label))
      setActive(null)
      setPhase('open')
    },
    [ref, plan, scene],
  )

  const count = figure?.callouts.length ?? 0
  // biome-ignore lint/correctness/useExhaustiveDependencies: `beats`, `cut` and `seek` never change
  useEffect(() => {
    const after = (ms: number, then: () => void) => {
      const timer = setTimeout(then, reduced && phase !== 'open' ? 30 : ms)
      return () => clearTimeout(timer)
    }
    switch (phase) {
      // Asked for early, the scene jumps to its last moment and the camera gets there first.
      case 'cutting':
        return after(askedFor ? 850 : 30, cut)
      case 'closing':
        return after(1500, () => setPhase('returning'))
      case 'returning':
        return after(480, () => {
          setFigure(null)
          seek(reduced ? beats.length : 0)
          setPhase('playing')
        })
      case 'open': {
        if (picked || !naming) return
        if (active === null) return after(1900, () => setActive(0))
        const isLast = active === count - 1
        return after(isLast ? 2100 : 1500, () => {
          if (active < count - 1) {
            setActive(active + 1)
            return
          }
          setActive(null)
          if (!askedFor) setPhase('closing')
        })
      }
    }
  }, [phase, askedFor, picked, naming, active, count, reduced])

  const open = phase === 'open' || phase === 'cutting'
  return {
    ref,
    state,
    figure,
    phase,
    open,
    active,
    live: live && (phase === 'playing' || phase === 'cutting'),
    keys: live && phase === 'playing' ? state.keys : null,
    pick: (index: number) => {
      setAskedFor(true)
      setPicked(true)
      setActive(index)
    },
    toggle: () => {
      if (open) {
        setAskedFor(false)
        setPicked(false)
        setActive(null)
        setPhase('closing')
      } else if (phase === 'playing') {
        setAskedFor(true)
        if (!reduced) seek(beats.length)
        setPhase('cutting')
      }
    },
  }
}
export type TakeApartRun = ReturnType<typeof useTakeApart>
