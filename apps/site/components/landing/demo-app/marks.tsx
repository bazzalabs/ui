/* The marks of Ship, the desktop app in these pictures: repositories, models, labels, and how a chat stands. */
import type { CSSProperties } from 'react'

export const repos = {
  bazza: { name: 'bazza/ui', image: '/landing/bazza-ui.png' },
  ship: { name: 'Ship', image: '/landing/ship.png' },
  admin: { name: 'admin', image: null },
} as const
export type Repo = keyof typeof repos
export const repoIds = Object.keys(repos) as Repo[]

const markBox = (size: number): CSSProperties => ({
  width: size,
  height: size,
  borderRadius: size * 0.26,
})
const markEdge = 'shrink-0 shadow-[0_0_0_.5px_var(--ship-border-image)]'

export function RepoMark({ repo, size = 14 }: { repo: Repo; size?: number }) {
  const { image } = repos[repo]
  if (image) {
    return <img src={image} alt="" className={markEdge} style={markBox(size)} />
  }
  return (
    <span
      className="grid shrink-0 place-items-center font-semibold"
      style={{
        ...markBox(size),
        fontSize: size * 0.62,
        lineHeight: 1,
        background: 'var(--ship-orange-tint)',
        color: 'var(--ship-orange-text)',
      }}
    >
      A
    </span>
  )
}

export const models = {
  claude: 'Claude Opus 5.5',
  gpt: 'GPT-6.1 Sol',
  gemini: 'Gemini Pro',
} as const
export type Model = keyof typeof models
export const modelIds = Object.keys(models) as Model[]

export const ModelMark = ({ model }: { model: Model }) => (
  <img
    src={`/landing/models/${model}.svg`}
    alt=""
    className={markEdge}
    style={markBox(14)}
  />
)
export const ModelMarks = ({ models }: { models: Model[] }) => (
  <span className="flex gap-0.5">
    {models.map((model) => (
      <ModelMark key={model} model={model} />
    ))}
  </span>
)

/** Labels on a pull request. */
export const labels = [
  { name: 'menus', color: '#6366f1' },
  { name: 'filters', color: '#22a55a' },
  { name: 'video', color: '#f0762f' },
  { name: 'accessibility', color: '#3b82f6' },
  { name: 'performance', color: '#f43f5e' },
  { name: 'docs', color: '#a855f7' },
] as const
export const LabelDot = ({ color }: { color: string }) => (
  <span
    className="shrink-0 rounded-full transition-colors duration-150"
    style={{ width: 9, height: 9, background: color }}
  />
)

export type ChatState = 'needed' | 'reply' | 'failed' | 'draft'
/** The lit dots of each state on a 7 by 7 grid: column, row. */
const litDots: Record<ChatState, string> = {
  needed: '3,1 3,2 3,3 3,5',
  failed: '1,1 2,2 3,3 4,4 5,5 5,1 4,2 2,4 1,5',
  draft: '1,3 3,3 5,3',
  reply: '2,0 3,0 4,0 1,1 5,1 0,2 6,2 0,3 6,3 0,4 6,4 1,5 5,5 2,6 3,6 4,6',
}
const stateColors: Record<ChatState, string> = {
  needed: 'orange-text',
  failed: 'red-text',
  draft: 'text-tertiary',
  reply: 'text-tertiary',
}
/** How a chat stands. The dots grow a little towards the bottom. */
export const StateMark = ({ state }: { state: ChatState }) => (
  <svg
    width={14}
    height={14}
    viewBox="-1 -1 72 72"
    className="block shrink-0"
    style={{ fill: `var(--ship-${stateColors[state]})` }}
    aria-hidden="true"
  >
    {litDots[state].split(' ').map((dot) => {
      const [column, row] = dot.split(',').map(Number) as [number, number]
      const side = 7.4 + row * 0.3
      const inset = (10 - side) / 2
      return (
        <rect
          key={dot}
          x={column * 10 + inset}
          y={row * 10 + inset}
          width={side}
          height={side}
          rx={side * 0.26}
        />
      )
    })}
  </svg>
)
