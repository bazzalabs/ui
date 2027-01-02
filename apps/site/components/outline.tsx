'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'

/** How far below the top of the window a heading's section starts being the one you're in. */
const readingLine = 160

/**
 * Which of a page's headings you've scrolled to, given their addresses. Before
 * the first one it's that one, or -1 when `canBeNone`.
 */
export function useReading(urls: readonly string[], canBeNone = false) {
  const [active, setActive] = useState(canBeNone ? -1 : 0)
  useEffect(() => {
    if (urls.length === 0) return
    let frame = 0
    const find = () => {
      frame = 0
      // Each time anew, as the sidebar can be there before the page is.
      const headings = urls.map((url) => document.getElementById(url.slice(1)))
      const { scrollHeight } = document.documentElement
      const atEnd = scrollY > 0 && scrollY + innerHeight >= scrollHeight - 2
      const isShown = (heading: HTMLElement | null) =>
        heading?.checkVisibility() ?? false
      const passed = headings.findLastIndex(
        (heading) =>
          isShown(heading) &&
          (heading?.getBoundingClientRect().top ?? 0) <= readingLine,
      )
      // The last sections can't reach the line, so at the end it's the one asked for, or the last.
      const asked = urls.indexOf(location.hash)
      setActive(
        atEnd
          ? asked >= 0 && asked >= passed
            ? asked
            : headings.findLastIndex(isShown)
          : canBeNone
            ? passed
            : Math.max(passed, headings.findIndex(isShown), 0),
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
  }, [urls, canBeNone])
  return active
}

/** The sections of a page, named by the address of their headings, with a marker beside the one you're in. */
export function Outline({
  label,
  urls,
  children,
}: {
  label: string
  urls: readonly string[]
  /** The links, given the address of the one you're in. */
  children: (current: string | undefined) => ReactNode
}) {
  const outline = useRef<HTMLElement>(null)
  const active = useReading(urls)
  const [top, setTop] = useState(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: `active` decides which link is current.
  useEffect(() => {
    const box = outline.current
    const link = box?.querySelector<HTMLElement>('[aria-current]')
    if (!box || !link) return
    setTop(link.offsetTop)
    // An outline longer than the window scrolls on its own.
    const { scrollTop, clientHeight } = box
    const shown =
      link.offsetTop >= scrollTop &&
      link.offsetTop < scrollTop + clientHeight - 32
    if (!shown) box.scrollTop = link.offsetTop - clientHeight / 2
  }, [active])
  return (
    <nav className="toc" aria-label={label} ref={outline}>
      <span className="toc-marker" style={{ translate: `0 ${top}px` }} />
      {children(urls[active])}
    </nav>
  )
}
