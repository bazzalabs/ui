'use client'

import { cn } from '@/lib/utils'
import { type SceneId, scenes } from '../scenes'
import { CameraView } from './camera-view'
import { KeyCaps } from './key-caps'
import { useBeats, useInView, usePaused, usePlaying } from './playback'
import { Pointer } from './pointer'
import type { BaseState, Scene } from './types'

/** A scene at one moment, for a state someone else is keeping. */
export function SceneView({
  scene,
  state,
  live,
}: {
  scene: Scene
  state: BaseState
  live: boolean
}) {
  return (
    <CameraView
      camera={scene.camera(state)}
      lens={scene.lens}
      label={scene.label}
      live={live}
    >
      {scene.view(state)}
      <Pointer target={state.pointer} press={state.press} />
    </CameraView>
  )
}

/** Plays a scene while it's on screen. */
export function useScene(scene: Scene, amount?: number) {
  const [ref, inView] = useInView(amount)
  const { paused } = usePaused()
  const live = usePlaying(inView)
  const { state } = useBeats(scene.initial, scene.beats, {
    active: live,
    hold: paused,
    restAt: scene.restAt ?? scene.beats.length,
  })
  return { ref, state, live, keys: live || paused ? state.keys : null, paused }
}

export function ScenePlayer({
  scene: id,
  className,
}: {
  scene: SceneId
  className?: string
}) {
  const scene: Scene = scenes[id]
  const { ref, state, live, keys } = useScene(scene)
  return (
    <div ref={ref} className={cn('relative isolate', className)}>
      <SceneView scene={scene} state={state} live={live} />
      <KeyCaps keys={keys} />
    </div>
  )
}
