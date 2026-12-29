import type { ReactNode } from 'react'
import type { Scene } from '../scene/types'

export type Box = [x: number, y: number, width: number, height: number]
/** Where each plate that's been cut is, by its id. */
export type Boxes = Record<string, Box>

/** One layer of a drawing. */
type PlateStyle = {
  id: string
  /** How high it stands once the drawing is open, in px. */
  height: number
  /** The plate it slots into, with posts drawn down to it. */
  on: string | null
  radius?: number
  /** Filled, with a shadow: a popup or a window. */
  solid?: boolean
  /** Not the library's: drawn dashed. */
  yours?: boolean
  /** Only an outline round what's on it. */
  outline?: boolean
  /** Falls away as the drawing opens. */
  leaves?: boolean
}

/** How to get one plate out of a scene. */
export type Cut = PlateStyle &
  (
    | {
        /** Finds it in the picture. */
        find: string
        /** Which of the matches, if not all. */
        nth?: number
        /** Room round what was found, in px. */
        grow?: number
      }
    | {
        /** Isn't in the picture: appears once it's open. */
        place: (boxes: Boxes) => Box
        view: ReactNode
      }
  )

/** A name that points at a plate, and what that part does. */
export type Callout = {
  name: string
  on: string
  side: 'left' | 'right'
  /** One of the parts is the reader's own, not the library's. */
  yours?: boolean
  does: string
}
/** A line through points on several plates. */
type Thread = [plate: string, x: number, y: number][]

/** What a scene comes apart into. */
export type Plan = {
  cuts: Cut[]
  callouts: Callout[]
  threads?: (boxes: Boxes) => Thread[]
  /** The angle it's seen from once it's open, in degrees. */
  rotate: [x: number, z: number]
  maxScale?: number
}
export type TakeApart = { scene: Scene; plan: Plan }

export type Plate = PlateStyle & {
  box: Box
  /** How high it is while the drawing is closed. */
  closedHeight: number
  /** Copied out of the picture, or else drawn for this. */
  node?: HTMLElement
  view?: ReactNode
}
export type Figure = Omit<Plan, 'cuts' | 'threads'> & {
  label: string
  plates: Plate[]
  threads: Thread[]
}
