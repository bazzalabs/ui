'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { tile } from './feature-card'
import { useMedia } from './scene/use-media'
import { styles } from './take-apart/plans/styles'
import {
  phonePadding,
  TakeApartStage,
  TakeApartToggle,
} from './take-apart/take-apart-stage'
import { useTakeApart } from './take-apart/use-take-apart'
import { getStarted } from './words'

/** The install commands go in from outside, as they're highlighted on the server. */
export function GetStarted({ children }: { children: ReactNode }) {
  const run = useTakeApart(styles)
  const showNames = useMedia('(min-width: 640px)')
  return (
    <section className={cn(tile, 'lg:flex-row')}>
      <TakeApartStage
        scene={styles.scene}
        run={run}
        showNames={showNames}
        padding={showNames ? [40, 40, 50, 60] : phonePadding}
        className="beside-words h-[340px] sm:h-[440px] lg:h-[600px] lg:flex-1"
      />
      <div className="flex min-w-0 flex-col justify-center p-7 sm:p-10 lg:w-[50%]">
        <h2 className="text-[clamp(1.75rem,3.1vw,3rem)] font-normal leading-[1.05] tracking-[-0.025em]">
          {getStarted.title}
        </h2>
        <p className="mt-4 max-w-[42ch] text-[17px] leading-[1.55] text-quiet">
          {getStarted.text}
        </p>
        <div className="mt-8 grid min-w-0 gap-5">{children}</div>
        <TakeApartToggle run={run} className="mt-8" />
      </div>
    </section>
  )
}
