'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { MenuIcon } from '@/components/menu-icons'
import { type Menu, menuNames } from '@/lib/menus'
import { cn } from '@/lib/utils'
import { tile } from './feature-card'
import { docs } from './links'
import { SceneView } from './scene/scene-player'
import type { Scene } from './scene/types'
import {
  combobox,
  commandMenu,
  contextMenu,
  dropdownMenu,
  select,
  suggestionMenu,
} from './scenes/menus'
import { SectionHeading } from './section-heading'
import { menuTexts, openings } from './words'

const cards: { menu: Menu; scene: Scene }[] = [
  { menu: 'dropdown-menu', scene: dropdownMenu },
  { menu: 'command-menu', scene: commandMenu },
  { menu: 'suggestion-menu', scene: suggestionMenu },
  { menu: 'select', scene: select },
  { menu: 'context-menu', scene: contextMenu },
  { menu: 'combobox', scene: combobox },
]
const CARD_GAP = 6

const ArrowButton = ({
  direction,
  disabled,
  onClick,
}: {
  direction: 'previous' | 'next'
  disabled: boolean
  onClick: () => void
}) => (
  <button
    type="button"
    aria-label={direction === 'previous' ? 'Previous menu' : 'Next menu'}
    disabled={disabled}
    onClick={onClick}
    className="press relative grid size-9 place-items-center rounded-full text-body shadow-[0_0_0_1px_var(--line)] transition-opacity duration-150 after:absolute after:-inset-1 hover:text-ink disabled:opacity-35"
  >
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d={direction === 'previous' ? 'M8.5 3 4.5 7l4 4' : 'M5.5 3l4 4-4 4'}
      />
    </svg>
  </button>
)

/** The menus, in a row that starts at the page's left edge, runs off the right, and leaves by the left as it's scrolled. */
export function MenusRow({ className }: { className: string }) {
  const row = useRef<HTMLDivElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)
  useEffect(() => {
    const el = row.current!
    const look = () => {
      setAtStart(el.scrollLeft < 8)
      setAtEnd(el.scrollLeft > el.scrollWidth - el.clientWidth - 8)
    }
    look()
    el.addEventListener('scroll', look, { passive: true })
    const resizes = new ResizeObserver(look)
    resizes.observe(el)
    return () => {
      el.removeEventListener('scroll', look)
      resizes.disconnect()
    }
  }, [])

  const scrollByCard = (cards: number) => {
    const el = row.current!
    const card = el.querySelector<HTMLElement>('a')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({
      left: cards * (card.offsetWidth + CARD_GAP),
      behavior: reduced ? 'instant' : 'smooth',
    })
  }

  return (
    <section
      id="menus"
      aria-label="Menus"
      className="scroll-mt-8 pt-24 lg:pt-36"
    >
      <div className={className}>
        <SectionHeading name="Menus" text={openings.menus}>
          <div className="flex gap-2.5">
            <ArrowButton
              direction="previous"
              disabled={atStart}
              onClick={() => scrollByCard(-1)}
            />
            <ArrowButton
              direction="next"
              disabled={atEnd}
              onClick={() => scrollByCard(1)}
            />
          </div>
        </SectionHeading>
      </div>
      <div className="menus-rail">
        <div
          ref={row}
          data-end={atEnd || undefined}
          className="menus-row menu-pictures flex gap-1.5 overflow-x-auto"
        >
          {cards.map(({ menu, scene }) => (
            <Link
              key={menu}
              href={docs[menu]}
              className={cn(tile, 'group/card shrink-0')}
            >
              <div className="relative h-[300px] overflow-hidden xl:h-[340px]">
                <SceneView scene={scene} state={{}} live={false} />
              </div>
              <div className="p-6 pt-2">
                <h3 className="flex items-center gap-2.5 text-[17px] font-medium tracking-[-0.015em]">
                  <MenuIcon menu={menu} size={20} className="-ml-0.5" />
                  <span className="underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-150 group-hover/card:decoration-current">
                    {menuNames[menu]}
                  </span>
                </h3>
                <p className="mt-1 text-[15px] leading-[1.5] text-quiet">
                  {menuTexts[menu]}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
