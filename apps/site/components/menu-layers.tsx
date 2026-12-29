'use client'

import {
  lazy,
  type PointerEvent,
  type ReactNode,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useNear } from './example-view'
import { useLook } from './look-switch'

const LayersMenu = lazy(() => import('./menu-layers-menu'))

/** How the parts are seen once they're apart: `rotateX` and `rotateZ`, in degrees. The stylesheet has the same. */
const TURN = 30

/** From a name to the layer it's about. */
interface Line {
  readonly name: string
  readonly path: string
  readonly end: readonly [x: number, y: number]
}

/** The row of the text that's about a part: it starts with the part's name. */
const nameOf = (row: Element) => row.querySelector('code')?.textContent ?? ''

/** Where the lines go, once the parts are in place. */
function measure(root: HTMLElement): Line[] {
  const { left, top } = root.getBoundingClientRect()
  return [...root.querySelectorAll('.layers-names li')].flatMap((row) => {
    const name = nameOf(row)
    const part = [
      ...root.querySelectorAll<HTMLElement>(`[data-part="${name}"]`),
    ].at(-1)
    const code = row.querySelector('code')
    if (!part || !code) return []
    const box = part.getBoundingClientRect()
    const from = code.getBoundingClientRect()
    // Its corner on the right is that far down the box round it.
    const turn = (TURN * Math.PI) / 180
    const down = part.offsetHeight * Math.cos(turn)
    const share = down / (down + part.offsetWidth * Math.sin(turn))
    const end = [box.right - left, box.top + box.height * share - top] as const
    const x = row.getBoundingClientRect().left - left - 8
    const y = from.top + from.height / 2 - top
    return { name, end, path: `M${x} ${y}h-16L${end.join(' ')}` }
  })
}

/** An open menu that comes apart into its parts, with the text about each beside it. */
export function MenuLayers({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const look = useLook()
  const near = useNear(root)
  const [apart, setApart] = useState(false)
  /** Whether the parts have stopped moving, for the lines to go to them. */
  const [settled, setSettled] = useState(false)
  const [on, setOn] = useState<string>()
  const [lines, setLines] = useState<Line[]>([])
  // biome-ignore lint/correctness/useExhaustiveDependencies: the other look has other sizes.
  useEffect(() => {
    const figure = root.current
    if (!settled || !figure) return
    const update = () => setLines(measure(figure))
    const resized = new ResizeObserver(update)
    const searched = new MutationObserver(update)
    resized.observe(figure)
    // A search changes how many items there are.
    const list = figure.querySelector('[data-part="List"]')
    if (list) {
      resized.observe(list)
      searched.observe(list, { childList: true })
    }
    return () => {
      resized.disconnect()
      searched.disconnect()
    }
  }, [settled, look])
  // Lights the row that's about the same part.
  useEffect(() => {
    for (const row of root.current?.querySelectorAll('.layers-names li') ?? [])
      row.toggleAttribute('data-on', nameOf(row) === on)
    for (const part of root.current?.querySelectorAll<HTMLElement>(
      '[data-part]',
    ) ?? [])
      part.toggleAttribute('data-on', part.dataset.part === on)
  }, [on])
  const point = ({ target, clientX, clientY }: PointerEvent) => {
    if (!(target instanceof Element)) return
    const row = target.closest('.layers-names li')
    const part = target.closest<HTMLElement>('[data-part]')?.dataset.part
    // The button shows through the portal, which is over the whole page.
    const isButton =
      part === 'Portal' &&
      document
        .elementsFromPoint(clientX, clientY)
        .some((under) => under.closest('[data-part="Trigger"]'))
    setOn(row ? nameOf(row) : isButton ? 'Trigger' : part)
  }
  return (
    <figure
      ref={root}
      className="layers"
      data-apart={apart || undefined}
      onPointerMove={point}
      onPointerLeave={({ pointerType }) => {
        if (pointerType === 'mouse') setOn(undefined)
      }}
    >
      <div className="layers-stage">
        <div className="preview layers-turn">
          <div
            ref={scene}
            className="layers-page"
            data-look={look}
            onTransitionEnd={({ target, propertyName }) => {
              if (target === scene.current && propertyName === 'transform')
                setSettled(apart)
            }}
          >
            {near && (
              <Suspense>
                <LayersMenu key={look} look={look} />
              </Suspense>
            )}
          </div>
        </div>
        <button
          type="button"
          className="bar-button layers-toggle"
          onClick={() => {
            setSettled(false)
            setApart(!apart)
          }}
        >
          {apart ? 'Put it back' : 'Take it apart'}
        </button>
      </div>
      <figcaption className="layers-names">{children}</figcaption>
      <svg
        className="layers-lines"
        data-shown={settled || undefined}
        aria-hidden="true"
      >
        {lines.map(({ name, path, end: [cx, cy] }) => (
          <g key={name} data-on={name === on || undefined}>
            <path d={path} />
            <circle cx={cx} cy={cy} r="2.5" />
          </g>
        ))}
      </svg>
    </figure>
  )
}
