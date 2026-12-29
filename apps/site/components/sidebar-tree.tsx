'use client'

import { useEffect, useMemo, useRef } from 'react'
import { Name } from './name'
import { useReading } from './outline'

export interface TreeHeading {
  readonly title: string
  /** Its address on the page, such as `#add-a-submenu`. */
  readonly url: string
}

/** How long a tree takes to fold or unfold, as in the CSS. */
const FOLDS = 200
/** How far the sidebar fades out at its top and at its end. */
const FADES = { top: 16, end: 80 }

const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Keeps the open page's line where it is while its tree unfolds under it and
 * the last one folds above it. It only moves to bring itself or its tree into view.
 */
export function treeSettles(box: HTMLElement, link: HTMLElement) {
  const topOf = (element: HTMLElement) => element.getBoundingClientRect().top
  const list = box.getBoundingClientRect()
  const tree =
    link.parentElement?.querySelector('.sidebar-tree[data-open="true"] > ul')
      ?.scrollHeight ?? 0
  const first = list.top + FADES.top
  const last = list.bottom - FADES.end - link.offsetHeight
  const now = topOf(link)
  const from = now >= first && now <= last ? now : list.top + list.height / 3
  const to = Math.max(Math.min(from, last - tree), first)
  const start = performance.now()
  let frame = 0
  const step = (time: number) => {
    const done = isStill() ? 1 : Math.min(Math.max(time - start, 0) / FOLDS, 1)
    box.scrollTop += topOf(link) - (from + (to - from) * done * (2 - done))
    if (done < 1) frame = requestAnimationFrame(step)
  }
  step(start)
  return () => cancelAnimationFrame(frame)
}

/** The headings of the open page, under its line in the sidebar. */
export function SidebarTree({
  headings,
  isOpen,
}: {
  headings: readonly TreeHeading[]
  isOpen: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const urls = useMemo(
    () => (isOpen ? headings.map(({ url }) => url) : []),
    [headings, isOpen],
  )
  const reading = useReading(urls, true)
  const active = isOpen ? reading : -1
  // The sidebar follows a page that's further along than it shows.
  useEffect(() => {
    const link = box.current?.querySelectorAll('a')[active]
    const list = box.current?.closest('.sidebar-list')
    // On a phone there's no tree.
    if (!link?.checkVisibility() || !list) return
    const { top, bottom } = link.getBoundingClientRect()
    const shown = list.getBoundingClientRect()
    if (top < shown.top + FADES.top || bottom > shown.bottom - FADES.end)
      list.scrollBy({
        top: top - shown.top - shown.height / 2,
        behavior: isStill() ? 'auto' : 'smooth',
      })
  }, [active])
  return (
    <div className="sidebar-tree" data-open={isOpen} inert={!isOpen} ref={box}>
      <ul>
        {headings.map(({ title, url }, at) => (
          <li
            key={url}
            className="tree-item"
            data-at={
              at === active ? 'here' : at < active ? 'passed' : undefined
            }
          >
            <a
              className="tree-link hit-area"
              href={url}
              aria-current={at === active ? 'location' : undefined}
            >
              <Name>{title}</Name>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
