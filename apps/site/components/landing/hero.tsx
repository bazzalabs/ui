'use client'

import Link from 'next/link'
import { Brand } from '@/components/brand'
import { ThemeSwitch } from '@/components/theme-switch'
import { cn } from '@/lib/utils'
import { tile } from './feature-card'
import { docs, GITHUB } from './links'
import { PauseButton } from './scene/playback'
import { useMedia } from './scene/use-media'
import { hero } from './take-apart/plans/hero'
import {
  ActiveCallout,
  TakeApartStage,
  TakeApartToggle,
} from './take-apart/take-apart-stage'
import { useTakeApart } from './take-apart/use-take-apart'
import { hero as words } from './words'

const button =
  'press inline-flex h-10 items-center rounded-full px-4.5 text-[15px] font-medium'

const LineKind = ({ dashed, name }: { dashed?: boolean; name: string }) => (
  <span className="flex items-center gap-2">
    <i
      className={cn(
        'w-6',
        dashed
          ? 'h-0 border-t border-dashed !border-[var(--hair)]'
          : 'h-px bg-[var(--hair)]',
      )}
    />
    {name}
  </span>
)

export function Hero({
  sections,
}: {
  sections: { id: string; name: string }[]
}) {
  const run = useTakeApart(hero, 0.2)
  const showNames = useMedia('(min-width: 900px)')
  return (
    <header
      className={cn(
        tile,
        'min-h-[640px] lg:h-[calc(100svh-12px)] lg:max-h-[1100px]',
      )}
    >
      {/* The words and buttons add light to the picture in the dark, and take it away in the light. */}
      <div className="relative z-10 flex items-center justify-between p-6 sm:px-9 sm:py-7 mix-blend-multiply dark:mix-blend-plus-lighter">
        <Brand />
        <nav
          aria-label="Sections"
          className="flex min-h-9 items-center gap-5 text-[14px] font-medium text-body"
        >
          {sections.map(({ id, name }) => (
            <a
              key={id}
              href={`#${id}`}
              className="hover:text-ink max-sm:hidden"
            >
              {name}
            </a>
          ))}
          <a href={GITHUB} className="hover:text-ink">
            GitHub
          </a>
          <Link href={docs.start} className="hover:text-ink">
            Docs
          </Link>
          <ThemeSwitch />
        </nav>
      </div>
      <TakeApartStage
        scene={hero.scene}
        run={run}
        showNames={showNames}
        padding={showNames ? [80, 60, 150, 330] : [14, 16, 26, 16]}
        className="!absolute inset-0 max-lg:!relative max-lg:h-[320px] sm:max-lg:h-[480px]"
      />
      <div className="pointer-events-none relative z-10 mt-auto flex flex-wrap mix-blend-multiply dark:mix-blend-plus-lighter items-end justify-between gap-x-10 gap-y-5 p-7 sm:p-9 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        <div>
          <h1 className="max-w-[11em] text-[clamp(2rem,2.9vw,2.6875rem)] font-normal leading-[1.05] tracking-[-0.03em]">
            {words.title}
          </h1>
          <p className="mt-4 max-w-[34ch] text-[17px] leading-[1.5] text-quiet">
            {words.text}
          </p>
          <div className="mt-6 flex gap-2">
            <Link
              href={docs.start}
              className={cn(button, 'bg-solid text-on-solid')}
            >
              Get started
            </Link>
            <a href={GITHUB} className={cn(button, 'bg-tile-2 text-ink')}>
              GitHub
            </a>
          </div>
        </div>
        <div className="flex items-center gap-3 pr-10 max-[899px]:w-full max-[899px]:flex-wrap">
          <ActiveCallout
            run={run}
            className="min-h-[42px] w-full min-[900px]:hidden"
          />
          <p
            className={cn(
              'flex gap-x-5 pr-2 text-[13px] text-quiet transition-opacity duration-300 max-[899px]:hidden',
              run.phase !== 'open' && 'opacity-0',
            )}
          >
            <LineKind name="From bazza/ui" />
            <LineKind dashed name="Yours" />
          </p>
          <TakeApartToggle run={run} className="self-center" />
        </div>
      </div>
      <PauseButton className="bottom-9 right-7" />
    </header>
  )
}
