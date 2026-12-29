'use client'

import { useLayoutEffect, useRef, useState } from 'react'

/** The mouse pointer in a picture. It finds its `data-target` from layout, so a popup that's still scaling in never throws it off. */
export function Pointer({
  target,
  press,
}: {
  target?: string | null
  press?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState<{ x: number; y: number; z: number }>()

  useLayoutEffect(() => {
    const root = ref.current?.offsetParent as HTMLElement | null
    if (!root || !target) return
    const [id, across = '0.4', down = '0.6'] = target.split('@')
    let tries = 0
    const find = () => {
      const el = root.querySelector<HTMLElement>(`[data-target="${id}"]`)
      if (!el) {
        if (tries++ < 4) raf = requestAnimationFrame(find)
        return
      }
      let x = el.offsetWidth * +across
      let y = el.offsetHeight * +down
      for (
        let e: HTMLElement | null = el;
        e && e !== root;
        e = e.offsetParent as HTMLElement | null
      ) {
        x += e.offsetLeft
        y += e.offsetTop
      }
      const popup = el.closest<HTMLElement>('[data-popup]')
      const lift =
        Number.parseFloat(getComputedStyle(root).getPropertyValue('--lift')) ||
        0
      const height = popup ? (popup.dataset.popup === 'sub' ? 1.6 : 1) : 0
      setSpot({ x, y, z: lift ? lift * height + 2 : 0 })
    }
    let raf = requestAnimationFrame(find)
    return () => cancelAnimationFrame(raf)
  }, [target])

  return (
    <div
      ref={ref}
      className="pointer-events-none absolute left-0 top-0 z-[90]"
      style={{
        opacity: target && spot ? 1 : 0,
        transform: spot?.z
          ? `translate3d(${spot.x}px, ${spot.y}px, ${spot.z}px)`
          : `translate(${spot?.x ?? 0}px, ${spot?.y ?? 0}px)`,
        transition:
          'transform 520ms cubic-bezier(.45,.05,.2,1), opacity 180ms ease',
      }}
    >
      <svg
        width="20"
        height="24"
        viewBox="0 0 20 24"
        aria-hidden="true"
        style={{
          transform: press ? 'scale(.86)' : 'none',
          transformOrigin: '3px 2px',
          transition: 'transform 110ms ease-out',
          filter: 'drop-shadow(0 1px 2px rgb(0 0 0 / .35))',
        }}
      >
        <path
          d="M3 2.2v15.6l4.05-3.6 2.5 5.9 2.85-1.2-2.5-5.75 5.4-.45L3 2.2Z"
          fill="#000"
          stroke="#fff"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}
