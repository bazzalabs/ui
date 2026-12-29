'use client'

/* The same menu written as components, then as data. Flip between them. As the menu moves, the lines
   that draw the part it's on light up. The samples are whole, and compile against the library as they are. */
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import type { ApiSamples } from './api-samples/load'
import { cardAnchor, tile } from './feature-card'
import { KeyCaps } from './scene/key-caps'
import { SceneView, useScene } from './scene/scene-player'
import {
  asComponents,
  asData,
  type MenuPart,
  type TwoApisState,
} from './scenes/two-apis'
import { Named } from './section-heading'
import { twoApis } from './words'

/** Which lines draw which part, first and last, counted from 1. */
type PartLines = Partial<Record<MenuPart, [first: number, last: number][]>>
const apis: {
  id: keyof ApiSamples
  scene: typeof asData
  lines: PartLines
}[] = [
  {
    id: 'components',
    scene: asComponents,
    lines: { rename: [[4, 4]], status: [[6, 6]], options: [[12, 16]] },
  },
  {
    id: 'data',
    scene: asData,
    lines: {
      rename: [[2, 7]],
      status: [
        [9, 10],
        [23, 23],
      ],
      options: [[11, 20]],
      search: [[43, 44]],
    },
  },
]

function Source({
  html,
  lines,
  part,
}: {
  html: string
  lines: PartLines
  part?: MenuPart
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const lit = (part && lines[part]) || []
    for (const [i, line] of box.current?.querySelectorAll('.line').entries() ??
      []) {
      line.toggleAttribute(
        'data-lit',
        lit.some(([first, last]) => i + 1 >= first && i + 1 <= last),
      )
    }
  }, [part, lines])
  return (
    <div
      ref={box}
      className="source code font-mono text-[11.5px] leading-[18px] sm:text-[12px]"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own code, highlighted
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

export function TwoApis({ samples }: { samples: ApiSamples }) {
  const [index, setIndex] = useState(0)
  const { scene } = apis[index]!
  const { ref, state, live, keys, paused } = useScene(scene, 0.3)
  const part = live || paused ? (state as TwoApisState).part : undefined

  const id = useId()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const onKeyDown = (event: KeyboardEvent) => {
    const other = 1 - index
    const next = { ArrowRight: other, ArrowLeft: other, Home: 0, End: 1 }[
      event.key
    ]
    if (next === undefined) return
    event.preventDefault()
    setIndex(next)
    tabs.current[next]?.focus()
  }

  return (
    <div id="two-apis" className={cn(tile, cardAnchor)}>
      <div
        ref={ref}
        className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] [&>*]:min-w-0"
      >
        <div className="flex flex-col">
          <div className="relative isolate h-[340px] overflow-hidden sm:h-[420px] lg:h-auto lg:flex-1">
            <div className="beside-code absolute inset-0">
              <SceneView scene={scene} state={state} live={live} />
            </div>
            <KeyCaps keys={keys} />
          </div>
          <div className="p-6 pt-3 sm:px-7 sm:pb-7">
            <h4 className="text-[17px] font-medium tracking-[-0.015em] text-ink">
              <Named name={twoApis.name} title={twoApis.title} />
            </h4>
            <div className="mt-1.5 grid max-w-[52ch] text-[15px] leading-[1.55] text-quiet">
              {apis.map((api, i) => (
                <p
                  key={api.id}
                  aria-hidden={i !== index}
                  data-on={i === index || undefined}
                  className="flip"
                >
                  {twoApis[api.id].text}
                </p>
              ))}
            </div>
            <div
              role="tablist"
              aria-label="API"
              className="relative mt-5 inline-grid grid-cols-2 rounded-full bg-page p-1 shadow-[0_0_0_1px_var(--line)]"
              onKeyDown={onKeyDown}
            >
              <i
                aria-hidden="true"
                className="tab-thumb absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-solid"
                style={{ transform: `translateX(${index * 100}%)` }}
              />
              {apis.map((api, i) => (
                <button
                  key={api.id}
                  ref={(el) => {
                    tabs.current[i] = el
                  }}
                  type="button"
                  role="tab"
                  id={`${id}-tab-${i}`}
                  aria-selected={i === index}
                  aria-controls={`${id}-panel-${i}`}
                  tabIndex={i === index ? 0 : -1}
                  onClick={() => setIndex(i)}
                  className={cn(
                    'relative h-8 rounded-full px-4 text-[13.5px] font-medium transition-colors duration-200 after:absolute after:-inset-y-1.5 after:inset-x-0',
                    i === index ? 'text-on-solid' : 'text-body hover:text-ink',
                  )}
                >
                  {twoApis[api.id].title}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="grid items-center border-line p-6 max-lg:border-t sm:p-7">
          {apis.map((api, i) => (
            <div
              key={api.id}
              role="tabpanel"
              id={`${id}-panel-${i}`}
              aria-labelledby={`${id}-tab-${i}`}
              inert={i !== index}
              data-on={i === index || undefined}
              className={cn('flip', i !== index && 'max-lg:hidden')}
            >
              <Source
                html={samples[api.id]}
                lines={api.lines}
                part={i === index ? part : undefined}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
