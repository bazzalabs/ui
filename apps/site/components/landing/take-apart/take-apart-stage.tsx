'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils'
import { KeyCaps } from '../scene/key-caps'
import { SceneView } from '../scene/scene-player'
import type { Camera } from '../scene/types'
import { CalloutName, ExplodedView, type Padding } from './exploded-view'
import type { TakeApart } from './types'
import type { TakeApartRun } from './use-take-apart'

export const phonePadding: Padding = [22, 22, 34, 22]

/** The live picture, and the drawing it comes apart into. */
export function TakeApartStage({
  scene,
  run,
  padding,
  side = 0,
  showNames,
  className,
}: {
  scene: TakeApart['scene']
  run: TakeApartRun
  padding: Padding
  /** Room kept clear on the right, for something laid over it. */
  side?: number
  showNames: boolean
  className?: string
}) {
  // Where the picture's camera was when it was cut.
  const camera = useRef<Camera | null>(null)
  if (run.figure) camera.current ??= scene.camera(run.state)
  else camera.current = null

  const away = run.phase === 'open' || run.phase === 'closing'
  return (
    <div
      ref={run.ref}
      className={cn('ground relative isolate overflow-hidden', className)}
    >
      {run.figure && (
        <ExplodedView
          figure={run.figure}
          camera={camera.current!}
          lens={scene.lens}
          active={run.active}
          open={run.phase === 'open'}
          onPick={run.pick}
          showNames={showNames}
          padding={padding}
          side={side}
        />
      )}
      <div
        className="live-picture absolute inset-0"
        data-away={away || undefined}
      >
        <SceneView scene={scene} state={run.state} live={run.live} />
      </div>
      <KeyCaps keys={run.keys} />
    </div>
  )
}

export const TakeApartToggle = ({
  run,
  className,
}: {
  run: TakeApartRun
  className?: string
}) => (
  <button
    type="button"
    aria-pressed={run.open}
    onClick={run.toggle}
    className={cn(
      'press relative inline-flex h-8 shrink-0 items-center gap-2 self-start rounded-full bg-page px-3 text-[13px] font-medium text-body shadow-[0_0_0_1px_var(--line)] after:absolute after:-inset-1.5 hover:text-ink',
      className,
    )}
  >
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {[-1, 0, 1].map((layer) => (
        <path
          key={layer}
          d="M7 4.6 12 7 7 9.4 2 7Z"
          className="transition-transform duration-300 ease-[cubic-bezier(.32,.72,0,1)]"
          style={{
            transform: `translateY(${layer * (run.open ? 3 : 1.4)}px)`,
          }}
        />
      ))}
    </svg>
    {run.open ? 'Put it back' : 'Take it apart'}
  </button>
)

/** The part being pointed at, and what it does. */
export function ActiveCallout({
  run: { figure, active },
  className,
}: {
  run: TakeApartRun
  className?: string
}) {
  const callout = figure?.callouts[active ?? 0]
  return (
    <p
      className={cn(
        'text-[14px] leading-[1.45] text-quiet transition-opacity duration-200',
        active === null && 'opacity-0',
        className,
      )}
    >
      <span className="font-mono text-[12.5px] text-[var(--pen)]">
        {callout && <CalloutName callout={callout} />}
      </span>
      <span className="mx-2 text-line">|</span>
      {callout?.does}
    </p>
  )
}
