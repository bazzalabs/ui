import type { ClientRectObject, VirtualElement } from '@floating-ui/dom'
import type { Rect } from '../aim-guard/aim-guard.js'

// ============================================================================
// Anchor sources (design §4.5)
// ============================================================================

/**
 * What a popup is placed against: an element (a trigger, an input), a point
 * (a context menu's pointer), or a rect a member measures (a suggestion
 * menu's caret). A member resolves one source, in the order its Positioner's
 * `anchor`, the context point, the caret, the trigger element.
 */
export type AnchorSource =
  | {
      type: 'element'
      element: Element
    }
  | {
      type: 'point'
      x: number
      y: number
      /**
       * The point's size, as a square from it (a touch gets a bigger
       * anchor).
       * @default 0
       */
      size?: number
    }
  | {
      type: 'rect'
      /**
       * Measures the rect in the viewport (a `DOMRect` is one), read each
       * time the popup is placed. `null` keeps the last rect it measured.
       */
      getRect: () => Rect | null
      /**
       * The element the rect is measured in (a host input): scrolling its
       * containers places the popup again.
       */
      contextElement?: Element | undefined
      /**
       * When the rect is measured again while the popup is open: `'resize'`
       * when the placement's own tracking places it (scroll, resize, layout
       * shift), `'frame'` on every animation frame too (a caret that moves
       * as the text does).
       */
      track: 'resize' | 'frame'
    }

/** A rect as Floating UI reads one. */
export function clientRect(rect: Rect): ClientRectObject {
  return {
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
    top: rect.top,
    left: rect.left,
    right: rect.right,
    bottom: rect.bottom,
  }
}

const EMPTY_RECT: Rect = {
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
}

/** A rect anchor's reader: the rect it measured last, measuring again. */
export interface RectReader {
  /** Measures the rect again; returns whether it changed. */
  read(): boolean
  /** The rect measured last. */
  current(): Rect
}

/** Reads a rect source, keeping the last rect it measured. */
export function createRectReader(getRect: () => Rect | null): RectReader {
  let last: Rect | null = null
  return {
    read() {
      const next = getRect()
      if (!next) return false
      const changed =
        !last ||
        last.left !== next.left ||
        last.top !== next.top ||
        last.width !== next.width ||
        last.height !== next.height
      last = next
      return changed
    },
    current: () => last ?? EMPTY_RECT,
  }
}

/**
 * The reference Floating UI places against: the element itself, or a
 * virtual element for a point or a rect.
 */
export function referenceOf(
  anchor: AnchorSource,
  rectReader: RectReader | null,
): Element | VirtualElement {
  switch (anchor.type) {
    case 'element':
      return anchor.element
    case 'point': {
      const size = anchor.size ?? 0
      const rect = clientRect({
        left: anchor.x,
        top: anchor.y,
        right: anchor.x + size,
        bottom: anchor.y + size,
        width: size,
        height: size,
      })
      return { getBoundingClientRect: () => rect }
    }
    case 'rect': {
      const reader = rectReader ?? createRectReader(anchor.getRect)
      return {
        getBoundingClientRect: () => {
          reader.read()
          return clientRect(reader.current())
        },
        contextElement: anchor.contextElement,
      }
    }
  }
}
