import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icon } from '../icons'
import { type Model, ModelMark, ModelMarks, models } from './marks'

/** A filter in use: the field, how it compares, its value and a way to drop it. */
export function FilterChip({
  target,
  icon,
  name,
  operator,
  value,
}: {
  target?: string
  icon: ReactNode
  name: string
  operator: string
  value: ReactNode
}) {
  const segment =
    'flex h-6 shrink-0 items-center gap-1 whitespace-nowrap bg-[var(--ship-chip)] px-2'
  return (
    <span
      className="pop inline-flex gap-px overflow-hidden rounded-lg text-[13px] font-[450] leading-none"
      style={{ transformOrigin: '0 50%' }}
    >
      <span className={cn(segment, 'text-[var(--ship-text-secondary)]')}>
        {icon}
        {name}
      </span>
      <span
        data-target={target && `${target}-operator`}
        className={cn(segment, 'text-[var(--ship-text-tertiary)]')}
      >
        {operator}
      </span>
      <span
        data-target={target && `${target}-value`}
        className={cn(segment, 'text-[var(--ship-text-primary)]')}
      >
        {value}
      </span>
      <span
        className={cn(
          segment,
          'w-6 justify-center px-0 text-[var(--ship-text-tertiary)]',
        )}
      >
        <Icon name="close" />
      </span>
    </span>
  )
}

export type FilterState = {
  models?: Model[]
  /** Only chats with a failed subagent, or without one. */
  failed?: 'includes' | 'excludes'
}

export function ActiveFilters({
  state: { models: picked = [], failed },
}: {
  state: FilterState
}) {
  return (
    <>
      {picked.length > 0 && (
        <FilterChip
          icon={<Icon name="model" />}
          name="Model"
          operator={picked.length > 1 ? 'is any of' : 'is'}
          value={
            picked.length > 1 ? (
              <>
                <ModelMarks models={picked} />
                {picked.length} models
              </>
            ) : (
              <>
                <ModelMark model={picked[0]!} />
                {models[picked[0]!]}
              </>
            )
          }
        />
      )}
      {failed && (
        // The wrapper's own line of text makes this chip's row 1px taller.
        <span className="relative">
          <FilterChip
            icon={<Icon name="agent" />}
            name="Subagents"
            operator={failed}
            value="Failed"
          />
        </span>
      )}
    </>
  )
}
