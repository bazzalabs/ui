'use client'

import type { TOCItemType } from 'fumadocs-core/toc'
import { useEffect, useRef, useState } from 'react'

/** How far below the top of the window a heading's section starts being the one you're in. */
const readingLine = 160

/** The page's sections, with a marker beside the one you're in. */
export function Toc({ items }: { items: readonly TOCItemType[] }) {
  const list = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState(0)
  const [top, setTop] = useState(0)
  useEffect(() => {
    const headings = items.map(({ url }) =>
      document.getElementById(url.slice(1)),
    )
    let frame = 0
    const find = () => {
      frame = 0
      const { scrollHeight } = document.documentElement
      const atEnd = scrollY > 0 && scrollY + innerHeight >= scrollHeight - 2
      const passed = headings.findLastIndex(
        (heading) =>
          heading && heading.getBoundingClientRect().top <= readingLine,
      )
      // The last sections can't reach the line, so at the end it's the one asked for, or the last.
      const asked = items.findIndex(({ url }) => url === location.hash)
      setActive(
        atEnd
          ? asked > passed
            ? asked
            : items.length - 1
          : Math.max(passed, 0),
      )
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(find)
    }
    find()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    addEventListener('hashchange', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
      removeEventListener('hashchange', onScroll)
    }
  }, [items])
  useEffect(() => {
    const item = list.current?.children[active]
    if (!(item instanceof HTMLElement)) return
    setTop(item.offsetTop)
    const outline = list.current?.parentElement
    if (!outline) return
    // An outline longer than the window scrolls on its own.
    const { scrollTop, clientHeight } = outline
    const shown =
      item.offsetTop >= scrollTop &&
      item.offsetTop < scrollTop + clientHeight - 32
    if (!shown) outline.scrollTop = item.offsetTop - clientHeight / 2
  }, [active])
  return (
    <nav className="toc" aria-label="On this page">
      <span className="toc-marker" style={{ translate: `0 ${top}px` }} />
      <ul ref={list}>
        {items.map(({ title, url, depth }, index) => (
          <li key={url} className="toc-item" data-depth={depth}>
            <a
              className="toc-link"
              href={url}
              aria-current={index === active ? 'location' : undefined}
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
