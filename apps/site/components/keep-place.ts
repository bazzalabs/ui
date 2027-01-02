'use client'

import { useLayoutEffect, useRef } from 'react'

/** How far below the top of the window a heading's section starts being the one you're in. */
const readingLine = 160

/** The headings and rows you've scrolled past, and where they are in the window. */
const passed = () =>
  [
    ...document.querySelectorAll(
      '.main :is(h2, h3, section, li, code, tr, .prop)[id]',
    ),
  ]
    .filter((element) => element.checkVisibility())
    .map((element) => ({
      id: element.id,
      top: element.getBoundingClientRect().top,
    }))
    .filter(({ top }) => top <= readingLine)

/**
 * Leaves you at what you were reading when the page is told another way,
 * wherever that has it. Call what it returns before the change. `shown` is what
 * differs once the page has changed.
 */
export function useKeepPlace(shown: unknown, path: string) {
  const place = useRef<ReturnType<typeof passed>>([])
  const hash = useRef('')
  // biome-ignore lint/correctness/useExhaustiveDependencies: the page has changed when `shown` or `path` has.
  useLayoutEffect(() => {
    const at = place.current.findLast(({ id }) => document.getElementById(id))
    const asked = hash.current
    place.current = []
    hash.current = ''
    if (asked && !location.hash && document.getElementById(asked.slice(1)))
      history.replaceState(null, '', asked)
    if (!at) return
    // Next.js goes to the top of a page whose query has changed, right after this.
    queueMicrotask(() => {
      const top =
        document.getElementById(at.id)?.getBoundingClientRect().top ?? 0
      scrollBy({ top: top - at.top, behavior: 'instant' })
    })
  }, [shown, path])
  return () => {
    place.current = scrollY > 0 ? passed() : []
    hash.current = location.hash
  }
}
