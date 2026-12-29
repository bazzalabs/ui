import { cn } from '@/lib/utils'
import { type CreateStep, CreateTab } from '../create-tab'
import { LabelDot, labels } from '../demo-app/marks'
import { Icon } from '../icons'
import { CommandRow, Input, List, Popup } from '../kit'
import { type BaseState, type Beat, defineScene } from '../scene/types'

type State = BaseState & {
  page?: 'labels' | 'color'
  query?: string
  /** The highlighted color. */
  color?: string
  step?: CreateStep | null
}

const colors = [
  { name: 'Red', value: '#ef4444' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Violet', value: '#a855f7' },
  { name: 'Pink', value: '#ec4899' },
] as const
const RED = colors[0].value
const VIOLET = colors[4].value

const NEW_LABEL = 'triage'
const box = { left: 40, top: 64, width: 480 }

function Rows({ page, query, color, step }: State) {
  if (page === 'color') {
    return colors.map(({ name, value }) => (
      <div
        key={name}
        className={cn(
          'transition-opacity duration-150',
          step === 'creating' && 'opacity-50',
        )}
      >
        <CommandRow
          highlighted={color === value}
          icon={<LabelDot color={value} />}
        >
          {name}
        </CommandRow>
      </div>
    ))
  }
  if (query && !labels.some(({ name }) => name.includes(query))) {
    return (
      <CommandRow highlighted icon={<Icon name="add" size={15} />}>
        Create new label:{' '}
        <span className="text-muted-foreground">“{query}”</span>
      </CommandRow>
    )
  }
  const created = step !== undefined
  return (
    <>
      <CommandRow icon={<Icon name="chevron-left" size={15} />}>
        Back
      </CommandRow>
      {created && (
        <CommandRow highlighted checked icon={<LabelDot color={VIOLET} />}>
          {NEW_LABEL}
        </CommandRow>
      )}
      {labels.slice(0, created ? 4 : 5).map(({ name, color }) => (
        <CommandRow
          key={name}
          checked={false}
          icon={<LabelDot color={color} />}
        >
          {name}
        </CommandRow>
      ))}
    </>
  )
}

/* A page inside the same menu, where a label that isn't there is made. */
export const subpages = defineScene<State>({
  label:
    'Typing “triage” finds no label, so a page opens to pick a color. A tab above the menu says Create, Creating, then Created.',
  initial: { page: 'labels' },
  beats: [
    [700, {}],
    ...[...NEW_LABEL].map(
      (_, i): Beat<State> => [120, { query: NEW_LABEL.slice(0, i + 1) }],
    ),
    [900, {}],
    [750, { page: 'color', color: RED, step: 'idle', keys: ['↵'] }],
    [320, { color: colors[1].value, keys: ['↓'] }],
    [320, { color: colors[2].value, keys: ['↓'] }],
    [320, { color: colors[3].value, keys: ['↓'] }],
    [900, { color: VIOLET, keys: ['↓'] }],
    [1900, { step: 'creating', keys: ['↵'] }],
    [2300, { page: 'labels', query: '', step: 'created' }],
    [700, { step: null }],
  ],
  restAt: 12,
  lens: {
    size: [560, 400],
    frame: [700, 480],
    minScale: 0.4,
    perspective: 1500,
    lift: 24,
    blur: 0.8,
  },
  camera: () => ({
    target: [280, 200],
    at: [50, 52],
    rotate: [12, 20, -3],
    scale: 1.16,
    focus: [50, 46, 400, 280],
  }),
  view: (state) => {
    const picking = state.page === 'color'
    return (
      <>
        <CreateTab
          step={state.step}
          name={NEW_LABEL}
          color={picking ? (state.color ?? RED) : VIOLET}
          style={box}
        />
        <Popup instant style={box} className="!rounded-[18px]">
          <Input
            className="!max-h-12 !min-h-12 !text-[15px]"
            value={picking ? '' : state.query}
            placeholder={picking ? 'Pick a color' : 'Labels…'}
          />
          <List className="!py-1.5">
            <Rows {...state} />
          </List>
        </Popup>
      </>
    )
  },
})
