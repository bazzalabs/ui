'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Brand } from '@/components/brand'
import { ThemeSwitch } from '@/components/theme-switch'
import { cn } from '@/lib/utils'
import { docs } from './links'
import { useReducedMotion } from './scene/use-media'

/** Halfway down the header: what's under it there decides whether it's dark. */
const HEADER_MIDDLE = 26

/** Where the page is scrolled to: the section being read, whether the hero is behind, and whether the header is over the dark band. */
function useScrollSpot(sectionIds: string[], darkBandId: string) {
  const [current, setCurrent] = useState<string>()
  const [pastHero, setPastHero] = useState(false)
  const [overDark, setOverDark] = useState(false)
  const ids = sectionIds.join()
  useEffect(() => {
    const look = () => {
      const band = document.getElementById(darkBandId)?.getBoundingClientRect()
      setOverDark(
        !!band && band.top < HEADER_MIDDLE && band.bottom > HEADER_MIDDLE,
      )
      setPastHero(scrollY > innerHeight * 0.62)
      setCurrent(
        ids.split(',').findLast((id) => {
          const section = document.getElementById(id)
          return (
            !!section && section.getBoundingClientRect().top < innerHeight * 0.4
          )
        }),
      )
    }
    look()
    addEventListener('scroll', look, { passive: true })
    addEventListener('resize', look)
    return () => {
      removeEventListener('scroll', look)
      removeEventListener('resize', look)
    }
  }, [ids, darkBandId])
  return { current, pastHero, overDark }
}

/** Slides in once the hero, which has its own links, is behind. */
export function SiteHeader({
  sections,
  endId,
  darkBandId,
}: {
  sections: { id: string; name: string }[]
  /** What comes after the last section. No link is current from there on. */
  endId: string
  darkBandId: string
}) {
  const { current, pastHero, overDark } = useScrollSpot(
    [...sections.map(({ id }) => id), endId],
    darkBandId,
  )
  const strip = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  // biome-ignore lint/correctness/useExhaustiveDependencies: keeps the current link in the middle of the strip
  useEffect(() => {
    const el = strip.current
    const link = el?.querySelector<HTMLElement>('[aria-current]')
    if (!el || !link) return
    el.scrollTo({
      left: link.offsetLeft - el.clientWidth / 2 + link.offsetWidth / 2,
      behavior: reduced ? 'instant' : 'smooth',
    })
  }, [current, reduced])

  return (
    <header
      inert={!pastHero}
      className={cn(
        'site-header fixed inset-x-0 top-0 z-50 border-b border-line/70 bg-page/85 backdrop-blur-lg backdrop-saturate-150',
        overDark && 'band dark',
      )}
      style={{ transform: pastHero ? 'none' : 'translateY(calc(-100% - 2px))' }}
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-6 px-5 sm:px-8">
        <div className="flex h-13 items-center">
          <Brand />
        </div>
        <nav
          ref={strip}
          aria-label="On this page"
          className="no-scrollbars flex h-13 items-stretch overflow-x-auto text-[13.5px] font-medium max-lg:order-last max-lg:-mx-2.5 max-lg:h-10 max-lg:w-[calc(100%+20px)]"
        >
          {sections.map(({ id, name }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={current === id ? 'location' : undefined}
              className="section-link relative flex h-full shrink-0 items-center px-2.5 text-quiet hover:text-ink aria-[current]:text-ink"
            >
              {name}
            </a>
          ))}
        </nav>
        <div className="flex h-13 items-center gap-2 text-[13.5px] font-medium">
          <Link
            className="px-2.5 text-body hover:text-ink max-sm:hidden"
            href={docs.start}
          >
            Docs
          </Link>
          <ThemeSwitch />
          <Link
            className="press rounded-full bg-solid px-3.5 py-1.5 text-[13px] text-on-solid"
            href={docs.start}
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  )
}
