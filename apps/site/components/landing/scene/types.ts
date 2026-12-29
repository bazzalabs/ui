import type { ReactNode } from 'react'

/** One beat of a scene: how long it holds, in ms, and what changed to get here. */
export type Beat<State> = [hold: number, patch: Partial<State>]

export type BaseState = {
  /** What the pointer is on: a `data-target`, then how far across and down it, as in `option-gpt@0.1@0.5`. */
  pointer?: string | null
  /** The mouse button is down. */
  press?: boolean
  /** Keys being pressed. */
  keys?: string[] | null
}

export type Camera = {
  /** The point of the interface the camera looks at, in px. */
  target: [x: number, y: number]
  /** Where that point sits in the tile, in percent. */
  at: [x: number, y: number]
  /** The same, in a tile too small to show the whole frame. */
  atSmall?: [x: number, y: number]
  /** Degrees. */
  rotate: [x: number, y: number, z: number]
  scale: number
  /** What's sharp: an ellipse round a point of the tile (percent), and its radii (px at full size). */
  focus: [x: number, y: number, radiusX: number, radiusY: number]
  /** Where the light falls from, as a point of the tile. */
  light?: string
}

export type Lens = {
  /** The interface's own size. */
  size: [width: number, height: number]
  /** The tile size at which it's drawn at the camera's `scale`. */
  frame: [width: number, height: number]
  /** How far it may shrink in a smaller tile. */
  minScale?: number
  perspective?: number
  /** How high a popup floats over what's under it, in px. */
  lift?: number
  /** Strength of the blur round the focus. */
  blur?: number
}

export type Scene<State extends BaseState = any> = {
  /** Says what the picture shows, for people who can't see it. */
  label: string
  initial: State
  beats: Beat<State>[]
  /** The beat that's shown while it isn't playing. The last one, unless set. */
  restAt?: number
  lens: Lens
  camera: (state: State) => Camera
  view: (state: State) => ReactNode
}

export const defineScene = <State extends BaseState>(
  scene: Scene<State>,
): Scene<State> => scene

export const MAX_SCALE = 1.4
export const lensDefaults = {
  minScale: 0.6,
  perspective: 1700,
  lift: 34,
  blur: 1,
}

/** The mouse button going down, wherever the pointer is. */
export const PRESS: Beat<any> = [140, { press: true }]
