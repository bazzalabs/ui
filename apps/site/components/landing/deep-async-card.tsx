'use client'

import { cn } from '@/lib/utils'
import { Caption, cardAnchor, tile } from './feature-card'
import { useMedia } from './scene/use-media'
import { deepAsync } from './take-apart/plans/deep-async'
import {
  ActiveCallout,
  phonePadding,
  TakeApartStage,
  TakeApartToggle,
} from './take-apart/take-apart-stage'
import { useTakeApart } from './take-apart/use-take-apart'
import { features } from './words'

/** Deep search and async nodes together. This one comes apart. */
export function DeepAsyncCard() {
  const run = useTakeApart(deepAsync)
  const showNames = useMedia('(min-width: 640px)')
  return (
    <div id="deep-async" className={cn(tile, cardAnchor)}>
      <TakeApartStage
        scene={deepAsync.scene}
        run={run}
        showNames={showNames}
        padding={showNames ? [40, 40, 50, 40] : phonePadding}
        className="h-[330px] sm:h-[520px] xl:h-[600px]"
      />
      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
        <Caption
          {...features.deepAsync}
          worksIn={['dropdown-menu', 'context-menu', 'command-menu']}
        />
        <div className="flex min-h-[66px] items-end justify-between gap-5 px-6 pb-6 sm:px-7 sm:pb-7">
          <ActiveCallout
            run={run}
            className="self-center xl:self-end xl:pb-1"
          />
          <TakeApartToggle run={run} className="self-end" />
        </div>
      </div>
    </div>
  )
}
