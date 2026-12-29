/* Pictures of the real components: the class names are copied from the registry's styled ones. */
import { type CSSProperties, Fragment, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icon } from './icons'

export function Button({
  size,
  className,
  target,
  open,
  children,
}: {
  size?: 'sm'
  className?: string
  target?: string
  open?: boolean
  children: ReactNode
}) {
  return (
    <span
      data-target={target}
      data-open={open || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background text-sm font-medium shadow-xs data-open:bg-accent [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
        size === 'sm'
          ? 'h-8 gap-1.5 px-3 has-[>svg]:px-2.5'
          : 'h-9 px-4 py-2 has-[>svg]:px-3',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Popup({
  className,
  children,
  style,
  origin = '0 0',
  instant,
  sub,
}: {
  className?: string
  children: ReactNode
  style?: CSSProperties
  origin?: string
  /** Already open when the picture starts, so it doesn't animate in. */
  instant?: boolean
  /** Opens out of another popup, and floats higher. */
  sub?: boolean
}) {
  return (
    <div
      data-popup={sub ? 'sub' : ''}
      className={cn(
        'absolute z-50 divide-y overflow-hidden rounded-lg border bg-popover text-sm text-foreground drop-shadow-xl',
        !instant && 'pop',
        className,
      )}
      style={{ transformOrigin: origin, ...style }}
    >
      {children}
    </div>
  )
}

export const Caret = () => <span className="caret" />

export function Input({
  value,
  placeholder,
  className,
  right,
}: {
  value?: string
  placeholder: string
  className?: string
  right?: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex max-h-9.5 min-h-9.5 w-full items-center whitespace-pre px-4 text-sm',
        className,
      )}
    >
      {value ? (
        <>
          <span>{value}</span>
          <Caret />
        </>
      ) : (
        <>
          <Caret />
          <span className="text-muted-foreground">{placeholder}</span>
        </>
      )}
      {right && <span className="ml-auto">{right}</span>}
    </div>
  )
}

const IconSlot = ({ children }: { children: ReactNode }) => (
  <span className="flex size-4 min-h-4 min-w-4 shrink-0 items-center justify-center text-muted-foreground group-data-[highlighted]/row:text-primary">
    {children}
  </span>
)

function Label({ path, children }: { path?: string[]; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1 truncate">
      {path?.map((step) => (
        <Fragment key={step}>
          <span className="truncate text-muted-foreground">{step}</span>
          <Icon name="chevron-right" size={12} color="text-quaternary" />
        </Fragment>
      ))}
      <span className="truncate text-primary/90 group-data-[highlighted]/row:text-primary">
        {children}
      </span>
    </span>
  )
}

const Checkbox = ({ checked }: { checked: boolean }) => (
  <span
    data-check={checked ? 'on' : 'off'}
    className={cn(
      'flex size-4 min-h-4 min-w-4 shrink-0 items-center justify-center rounded-[4px] border border-input shadow-xs',
      checked && 'border-primary bg-primary text-primary-foreground',
    )}
  >
    {checked && <Icon name="check" size={12} />}
  </span>
)

export function Row({
  target,
  highlighted,
  icon,
  path,
  children,
  submenu,
  submenuOpen,
  checked,
  selected,
  pending,
  right,
  className,
}: {
  target?: string
  highlighted?: boolean
  icon?: ReactNode
  /** The submenus a search result is in. */
  path?: string[]
  children: ReactNode
  /** Opens a submenu. */
  submenu?: boolean
  submenuOpen?: boolean
  /** Has a checkbox, ticked or not. */
  checked?: boolean
  /** Can be the picked value, and is or isn't. */
  selected?: boolean
  /** Being dragged over. */
  pending?: boolean
  right?: ReactNode
  className?: string
}) {
  const label = (
    <>
      {icon && <IconSlot>{icon}</IconSlot>}
      <Label path={path}>{children}</Label>
    </>
  )
  return (
    <div
      data-target={target}
      data-row=""
      data-highlighted={highlighted || submenuOpen ? '' : undefined}
      data-pending={pending ? '' : undefined}
      className={cn(
        'group/row relative z-[1] flex h-8 w-full select-none items-center overflow-hidden px-4 text-sm data-[highlighted]:text-accent-foreground',
        'before:absolute before:left-1 before:right-1 before:top-0 before:z-[-1] before:h-full before:rounded-md data-[highlighted]:before:bg-accent',
        'data-pending:before:bg-accent data-pending:[&:has(+[data-pending])]:before:rounded-b-none data-pending:[[data-pending]+&]:before:rounded-t-none',
        submenu ? 'justify-between gap-4' : 'gap-2',
        selected !== undefined && 'justify-between',
        className,
      )}
    >
      {checked !== undefined && <Checkbox checked={checked} />}
      {submenu ? (
        <span className="flex items-center gap-2">{label}</span>
      ) : (
        label
      )}
      {right}
      {submenu && (
        <span
          className={cn(
            'size-4 shrink-0 text-muted-foreground/50',
            submenuOpen && 'text-muted-foreground',
          )}
        >
          <span className="grid size-4 place-items-center">
            <Icon name="caret-right" size={12} />
          </span>
        </span>
      )}
      {selected !== undefined && (
        <span
          className={cn(
            'flex size-4 shrink-0 items-center justify-center text-transparent',
            selected && 'text-primary/75',
            selected && highlighted && 'text-primary',
          )}
        >
          <Icon name="check" size={16} />
        </span>
      )}
    </div>
  )
}

export const Separator = () => <div className="my-1 h-px w-full bg-border" />

export const Group = ({ children }: { children: ReactNode }) => (
  <div className="flow-root">{children}</div>
)

export const GroupLabel = ({
  children,
  first,
}: {
  children: ReactNode
  first?: boolean
}) => (
  <div
    className={cn(
      'mb-1 mt-3 px-4 text-xs font-medium text-muted-foreground',
      first && 'mt-1',
    )}
  >
    {children}
  </div>
)

export const List = ({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) => <div className={cn('py-1', className)}>{children}</div>

/** A row of a command menu: taller than a dropdown's. */
export function CommandRow({
  highlighted,
  icon,
  checked,
  children,
}: {
  highlighted?: boolean
  icon: ReactNode
  checked?: boolean
  children: ReactNode
}) {
  return (
    <div
      data-highlighted={highlighted ? '' : undefined}
      className="group/row relative z-[1] flex h-10 w-full items-center gap-2 overflow-hidden px-4 text-sm text-primary/90 before:absolute before:inset-x-1.5 before:top-0 before:z-[-1] before:h-full before:rounded-md data-[highlighted]:text-primary data-[highlighted]:before:bg-accent"
    >
      {checked !== undefined && (
        <span className={cn(!checked && !highlighted && 'opacity-0')}>
          <Checkbox checked={checked} />
        </span>
      )}
      <IconSlot>{icon}</IconSlot>
      <Label>{children}</Label>
    </div>
  )
}

export const Kbd = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-sm border px-1 text-xs font-medium leading-none text-muted-foreground">
    {children}
  </span>
)

/** The dots of the registry's loading mark, a diamond with a trail running round it: column, row. */
const spinnerDots = [
  [3, 0],
  [4, 1],
  [5, 2],
  [6, 3],
  [5, 4],
  [4, 5],
  [3, 6],
  [2, 5],
  [1, 4],
  [0, 3],
  [1, 2],
  [2, 1],
] as const
export const Spinner = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 102 102"
    aria-hidden="true"
    className={cn('size-4 fill-current text-muted-foreground', className)}
  >
    {spinnerDots.map(([column, row], i) => (
      <rect
        key={`${column}-${row}`}
        x={2 + column * 15}
        y={2 + row * 15}
        width="8"
        height="8"
        className="spinner-dot"
        style={{ animationDelay: `${i * 80 - 960}ms` }}
      />
    ))}
  </svg>
)
