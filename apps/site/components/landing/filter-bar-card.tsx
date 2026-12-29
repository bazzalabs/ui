'use client'

import { cn } from '@/lib/utils'
import { tile } from './feature-card'
import { useMedia } from './scene/use-media'
import { Named } from './section-heading'
import {
  type CodeLine,
  filterBar,
  filterBarCode,
} from './take-apart/plans/filter-bar'
import {
  ActiveCallout,
  phonePadding,
  TakeApartStage,
  TakeApartToggle,
} from './take-apart/take-apart-stage'
import { type TakeApartRun, useTakeApart } from './take-apart/use-take-apart'
import { features } from './words'

const CODE_WIDTH = 400

function Line({
  line: { code, indent = 0, callout },
  index,
  run,
}: {
  line: CodeLine
  index: number
  run: TakeApartRun
}) {
  const open = run.phase === 'open'
  const delay = `${600 + index * 28}ms`
  const style = {
    paddingLeft: 12 + indent * 14,
    transitionDelay: open ? `${delay}, ${delay}, 0ms, 0ms` : '0ms',
  }
  const className = cn(
    'code-line min-h-[26px] rounded-[5px] py-[3px] pr-3 text-left [overflow-wrap:anywhere]',
    callout ? 'text-ink' : 'text-quiet',
  )
  const part = run.figure?.callouts.findIndex(({ name }) => name === callout)
  if (part === undefined || part < 0) {
    return (
      <div className={className} style={style}>
        {code || ' '}
      </div>
    )
  }
  return (
    <button
      type="button"
      data-on={run.active === part || undefined}
      aria-pressed={run.active === part}
      onClick={() => run.pick(part)}
      onPointerEnter={(event) =>
        event.pointerType === 'mouse' && run.pick(part)
      }
      className={className}
      style={style}
    >
      {code}
    </button>
  )
}

/** The filter bar, which comes apart beside the code that builds it. */
export function FilterBarCard() {
  const run = useTakeApart(filterBar)
  const showNames = useMedia('(min-width: 640px)')
  const showCode = useMedia('(min-width: 1024px)')
  const { name, title, text } = features.filterBar
  return (
    <section className={cn(tile, 'scroll-mt-16')}>
      <div className="relative">
        <TakeApartStage
          scene={filterBar.scene}
          run={run}
          showNames={showNames}
          padding={showNames ? [40, 60, 56, 60] : phonePadding}
          side={showCode ? CODE_WIDTH : 0}
          className="h-[340px] sm:h-[520px] lg:h-[700px]"
        />
        {showCode && (
          <div
            inert={run.phase !== 'open'}
            data-open={run.phase === 'open' || undefined}
            className="code-lines absolute inset-y-0 right-0 flex flex-col justify-center pb-10 pr-7"
            style={{ width: CODE_WIDTH }}
          >
            <div className="grid font-mono text-[12.5px] leading-[1.5]">
              {filterBarCode.map((line, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the lines never move
                <Line key={i} line={line} index={i} run={run} />
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="grid gap-x-10 gap-y-5 p-7 pt-3 sm:px-8 lg:grid-cols-[1fr_400px]">
        <div>
          <h2 className="text-[clamp(1.5rem,2.2vw,2rem)] font-normal leading-[1.1] tracking-[-0.035em]">
            <Named name={name} title={title} />
          </h2>
          <p className="mt-2.5 max-w-[56ch] text-[15px] leading-[1.55] text-quiet">
            {text}
          </p>
        </div>
        <div className="flex min-h-[62px] items-end justify-between gap-5">
          <ActiveCallout run={run} className="self-center" />
          <TakeApartToggle run={run} className="self-end" />
        </div>
      </div>
    </section>
  )
}
