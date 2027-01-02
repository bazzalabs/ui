'use client'

import {
  type Column,
  type ColumnDataType,
  type ColumnOption,
  type DataTableFilterActions,
  type FilterModel,
  type FilterOperatorDetailsBase,
  type FilterStrategy,
  type FiltersState,
  filterTypeOperatorDetails,
  getColumn,
  isOptionBasedColumn,
  type Locale,
  t,
} from '@bazza-ui/filters'
import { DropdownMenu, useRootContext } from '@bazza-ui/react/dropdown-menu'
import { clsx } from 'clsx'
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ListFilterIcon,
  XIcon,
} from 'lucide-react'
import {
  type ComponentProps,
  createContext,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import styles from './filter.module.css'

/** What `useDataTableFilters` returns, and a language. */
interface Bar<Row = any> {
  columns: Column<Row>[]
  filters: FiltersState
  actions: DataTableFilterActions
  strategy: FilterStrategy
  locale: Locale
  /** What one row is called, for a yes/no filter: "Issue is blocked". */
  entityName?: string
}

interface BarItem extends Bar {
  filter: FilterModel
  column: Column<any>
}

const BarContext = createContext<Bar | null>(null)
const ItemContext = createContext<BarItem | null>(null)

function useFilterContext(): Bar {
  const bar = useContext(BarContext)
  if (!bar) throw new Error('Put this part in a Filter.Provider')
  return bar
}

const useFilterItemContext = () => useContext(ItemContext)

/** What a part finds in the `Item` and the `Provider` around it, unless you pass it. */
type ItemProps = Partial<Pick<BarItem, 'filter' | 'column' | 'locale'>>

/** The filter a part is about, and the rest of the part's props. */
function useItem<Props extends ItemProps>(props: Props) {
  const { filter: ownFilter, column, locale, ...rest } = props
  const bar = useFilterContext()
  const around = useFilterItemContext()
  const filter = ownFilter ?? around?.filter
  if (!filter) throw new Error('Put this part in a Filter.Item')
  const item: BarItem = {
    ...bar,
    filter,
    column: column ?? getColumn(bar.columns, filter.columnId),
    locale: locale ?? bar.locale,
  }
  return [item, rest] as const
}

export interface FilterProviderProps<Row = unknown>
  extends Omit<Bar<Row>, 'locale'> {
  locale?: Locale
  children: ReactNode
}

function Provider<Row>({
  children,
  locale = 'en',
  ...bar
}: FilterProviderProps<Row>) {
  return <BarContext value={{ ...bar, locale }}>{children}</BarContext>
}

function Root({ className, ...props }: ComponentProps<'div'>) {
  return <div className={clsx(styles.Root, className)} {...props} />
}

interface MenuProps {
  /** Only these columns, instead of all of them. */
  columns?: Column<any>[]
  locale?: Locale
  rootProps?: Partial<ComponentProps<typeof DropdownMenu.Root>>
  /** A button of your own. */
  children?: ReactElement
}

function Menu({ columns, locale, rootProps, children }: MenuProps) {
  const bar = useFilterContext()
  const { filters, actions } = bar
  const language = locale ?? bar.locale
  const [search, setSearch] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  useFocusAfterRemoval(trigger, filters.length)

  const shown = (columns ?? bar.columns).filter(
    ({ type, hidden }) => !hidden && type !== 'bigint',
  )
  const filterOn = ({ id }: Column<any>) =>
    filters.find(({ columnId }) => columnId === id)

  return (
    <DropdownMenu.Root {...rootProps}>
      <DropdownMenu.Trigger
        ref={trigger}
        render={
          children ?? (
            <Trigger
              hasVisibleFilters={shown.some(filterOn)}
              locale={language}
            />
          )
        }
      />
      <Popup label={t('filter', language)}>
        <DropdownMenu.Surface search={search} onSearchChange={setSearch}>
          <DropdownMenu.Input
            className={styles.Input}
            placeholder={t('search', language)}
          />
          <DropdownMenu.List
            className={styles.List}
            label={t('filter', language)}
          >
            {shown.map((column) =>
              column.type === 'boolean' ? (
                <DropdownMenu.Item
                  key={column.id}
                  value={column.displayName}
                  className={styles.MenuItem}
                  onSelect={() => actions.setFilterValue(column, [true])}
                >
                  <Icon icon={column.icon} />
                  {column.displayName}
                </DropdownMenu.Item>
              ) : (
                <DropdownMenu.SubpageTrigger
                  key={column.id}
                  value={column.displayName}
                  targetPageId={column.id}
                  className={styles.MenuItem}
                >
                  <Icon icon={column.icon} />
                  {column.displayName}
                  <ChevronRightIcon className={styles.End} />
                </DropdownMenu.SubpageTrigger>
              ),
            )}
            {/* A search finds the options of every column too. */}
            {search.trim().length > 1 &&
              shown
                .filter(isOptionBasedColumn)
                .map((column) => (
                  <Options
                    key={column.id}
                    column={column}
                    filter={filterOn(column)}
                    hasPath
                  />
                ))}
            <DropdownMenu.Empty className={styles.Empty}>
              {t('noresults', language)}
            </DropdownMenu.Empty>
          </DropdownMenu.List>
        </DropdownMenu.Surface>
        {shown.map((column) => (
          <DropdownMenu.Subpage
            key={column.id}
            pageId={column.id}
            closeRootOnEsc
          >
            <Editor
              column={column}
              filter={filterOn(column)}
              locale={language}
              header={
                <DropdownMenu.Header className={styles.Header}>
                  <DropdownMenu.SubpageBack
                    className={styles.Back}
                    aria-label="Back"
                  >
                    <ChevronLeftIcon />
                  </DropdownMenu.SubpageBack>
                  {column.displayName}
                </DropdownMenu.Header>
              }
            />
          </DropdownMenu.Subpage>
        ))}
      </Popup>
    </DropdownMenu.Root>
  )
}

/** Focus goes with the filter it was in. This sends it to the menu's button instead. */
function useFocusAfterRemoval(
  trigger: { current: HTMLButtonElement | null },
  count: number,
) {
  const before = useRef(count)
  useEffect(() => {
    if (count < before.current && document.activeElement === document.body)
      trigger.current?.focus()
    before.current = count
  }, [trigger, count])
}

interface TriggerProps extends ComponentProps<'button'> {
  /** Shows the icon alone. */
  hasVisibleFilters?: boolean
  locale?: Locale
}

function Trigger({
  hasVisibleFilters,
  locale = 'en',
  className,
  children,
  ...props
}: TriggerProps) {
  const label = t('filter', locale)
  return (
    <button
      type="button"
      aria-label={hasVisibleFilters && !children ? label : undefined}
      className={clsx(styles.Trigger, className)}
      {...props}
    >
      {children ?? (
        <>
          <ListFilterIcon />
          {!hasVisibleFilters && label}
        </>
      )}
    </button>
  )
}

interface ListProps {
  children: (item: Pick<BarItem, 'filter' | 'column'>) => ReactNode
}

function List({ children }: ListProps) {
  const { filters, columns } = useFilterContext()
  return filters.map((filter) => (
    <Fragment key={filter.columnId}>
      {children({ filter, column: getColumn(columns, filter.columnId) })}
    </Fragment>
  ))
}

/** Keeps the filters on one line, which scrolls sideways. */
function ListMobileContainer({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div className={clsx(styles.ListMobileContainer, className)} {...props} />
  )
}

interface ActionsProps extends ComponentProps<'button'> {
  hasFilters?: boolean
  locale?: Locale
}

function Actions({ hasFilters, locale, className, ...props }: ActionsProps) {
  const bar = useFilterContext()
  if (!(hasFilters ?? bar.filters.length > 0)) return null
  return (
    <button
      type="button"
      className={clsx(styles.Actions, className)}
      onClick={() => bar.actions.removeAllFilters()}
      {...props}
    >
      {t('clear', locale ?? bar.locale)}
    </button>
  )
}

interface FilterItemProps
  extends Pick<BarItem, 'filter' | 'column'>,
    ComponentProps<'div'> {}

function Item({ filter, column, className, ...props }: FilterItemProps) {
  const bar = useFilterContext()
  return (
    <ItemContext value={{ ...bar, filter, column }}>
      <div
        data-column-id={column.id}
        data-column-type={column.type}
        className={clsx(styles.Item, className)}
        {...props}
      />
    </ItemContext>
  )
}

interface SubjectProps extends ComponentProps<'span'> {
  column?: Column<any>
  entityName?: string
}

function Subject({
  column: ownColumn,
  entityName,
  className,
  ...props
}: SubjectProps) {
  const bar = useFilterContext()
  const item = useFilterItemContext()
  const column = ownColumn ?? item?.column
  if (!column) throw new Error('Put this part in a Filter.Item')
  return (
    <span
      data-column-type={column.type}
      className={clsx(styles.Subject, className)}
      {...props}
    >
      <Icon icon={column.icon} />
      {column.type === 'boolean'
        ? (entityName ?? bar.entityName)
        : column.displayName}
    </span>
  )
}

function Operator(props: ItemProps & ComponentProps<'button'>) {
  const [item, { className, ...rest }] = useItem(props)
  const { filter, column, locale, actions } = item
  const operators: Record<
    string,
    FilterOperatorDetailsBase<string, any>
  > = filterTypeOperatorDetails[column.type as ColumnDataType]
  const current = operators[filter.operator]
  const change = (operator: any) =>
    actions.setFilterOperator(column.id, operator)
  const button = {
    'data-column-type': column.type,
    'data-operator': filter.operator,
    className: clsx(styles.Operator, className),
    children: current ? t(current.key, locale) : filter.operator,
    ...rest,
  }

  // Yes/no has two operators, so a click changes one for the other.
  if (column.type === 'boolean')
    return (
      <button
        type="button"
        onClick={() => change(current?.negation ?? current?.negationOf)}
        {...button}
      />
    )
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger {...button} />
      <Popup label={t('operators', locale)}>
        <DropdownMenu.Surface>
          <DropdownMenu.List
            className={styles.List}
            label={t('operators', locale)}
          >
            <DropdownMenu.RadioGroup
              value={filter.operator}
              onValueChange={change}
            >
              {Object.values(operators)
                .filter(({ target }) => target === current?.target)
                .map(({ key, value }) => (
                  <DropdownMenu.RadioItem
                    key={value}
                    value={value}
                    className={styles.MenuItem}
                    closeOnClick
                  >
                    {t(key, locale)}
                    <DropdownMenu.RadioItemIndicator className={styles.End}>
                      <CheckIcon />
                    </DropdownMenu.RadioItemIndicator>
                  </DropdownMenu.RadioItem>
                ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.List>
        </DropdownMenu.Surface>
      </Popup>
    </DropdownMenu.Root>
  )
}

function Value(props: ItemProps & ComponentProps<'button'>) {
  const [item, { className, ...rest }] = useItem(props)
  const { filter, column, locale } = item
  const { text, icon } = describe(item)
  const shared = {
    'data-column-type': column.type,
    className: clsx(styles.Value, className),
  }
  if (column.type === 'boolean')
    return <span {...shared}>{column.toggledStateName}</span>
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger {...shared} {...rest}>
        <Icon icon={icon} />
        <span className={styles.Text}>{text}</span>
      </DropdownMenu.Trigger>
      <Popup label={column.displayName}>
        <Editor column={column} filter={filter} locale={locale} />
      </Popup>
    </DropdownMenu.Root>
  )
}

/** The values of a filter in a few words, with the icon of the only option. */
function describe({ filter: { values }, column, locale }: BarItem) {
  if (isOptionBasedColumn(column)) {
    const picked = column
      .getOptions()
      .filter(({ value }) => values.includes(value))
    if (picked.length === 1)
      return { text: picked[0]?.label, icon: picked[0]?.icon }
    const name = column.displayName.toLowerCase()
    const several = name.endsWith('s') ? `${name}es` : `${name}s`
    return {
      text: `${picked.length} ${column.type === 'option' ? several : name}`,
    }
  }
  if (column.type === 'date') {
    const day = new Intl.DateTimeFormat(locale.replace('_', '-'), {
      dateStyle: 'medium',
    })
    return { text: day.formatRange(values[0], values.at(-1)) }
  }
  return { text: values.join(` ${t('and', locale)} `).trim() || '…' }
}

function Remove(props: ItemProps & ComponentProps<'button'>) {
  const [item, { className, ...rest }] = useItem(props)
  const { filter, column, locale, actions } = item
  return (
    <button
      type="button"
      aria-label={`${t('clear', locale)} ${column.displayName}`}
      className={clsx(styles.Remove, className)}
      onClick={() => actions.removeFilter(filter.columnId)}
      {...rest}
    >
      <XIcon />
    </button>
  )
}

function Popup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Positioner
        className={styles.Positioner}
        align="start"
        sideOffset={8}
      >
        <DropdownMenu.Popup aria-label={label} className={styles.Popup}>
          {children}
        </DropdownMenu.Popup>
      </DropdownMenu.Positioner>
    </DropdownMenu.Portal>
  )
}

function Icon({ icon: Icon }: Pick<ColumnOption, 'icon'>) {
  if (!Icon) return null
  return isValidElement(Icon) ? Icon : <Icon className={styles.Icon} />
}

interface EditorProps {
  column: Column<any>
  /** None until there's a value. */
  filter?: FilterModel
  locale: Locale
  header?: ReactNode
}

/** What a menu shows to pick a column's values: its options, or fields to type in. */
function Editor({ column, filter, locale, header }: EditorProps) {
  const { actions } = useFilterContext()
  const { closeAll } = useRootContext()
  if (isOptionBasedColumn(column))
    return (
      <DropdownMenu.Surface>
        {header}
        <DropdownMenu.Input
          className={styles.Input}
          placeholder={t('search', locale)}
        />
        <DropdownMenu.List className={styles.List} label={column.displayName}>
          <Options column={column} filter={filter} />
          <DropdownMenu.Empty className={styles.Empty}>
            {t('noresults', locale)}
          </DropdownMenu.Empty>
        </DropdownMenu.List>
      </DropdownMenu.Surface>
    )
  return (
    <DropdownMenu.Surface skipAutoFocus>
      {header}
      <DropdownMenu.FocusZone>
        <Fields
          column={column}
          filter={filter}
          actions={actions}
          locale={locale}
          onDone={closeAll}
        />
      </DropdownMenu.FocusZone>
    </DropdownMenu.Surface>
  )
}

interface OptionsProps {
  column: Column<any>
  filter?: FilterModel
  /** Says which column they're from. */
  hasPath?: boolean
}

function Options({ column, filter, hasPath }: OptionsProps) {
  const { actions, locale } = useFilterContext()
  const values: string[] = filter?.values ?? []
  // Those that were picked as the list opened come first.
  const [first] = useState(values)
  const options = column.getOptions()
  const counts = column.getFacetedUniqueValues()
  // `Empty` is only for a search that finds nothing, and these may still load.
  if (options.length === 0 && !hasPath)
    return <div className={styles.Empty}>{t('noresults', locale)}</div>
  return (
    <DropdownMenu.CheckboxGroup
      value={values}
      onValueChange={(next) =>
        next.length > 0
          ? actions.setFilterValue(column, next)
          : actions.removeFilter(column.id)
      }
    >
      {[
        ...options.filter(({ value }) => first.includes(value)),
        ...options.filter(({ value }) => !first.includes(value)),
      ].map(({ value, label, icon }) => (
        <DropdownMenu.CheckboxItem
          key={value}
          value={value}
          keywords={[label, column.displayName]}
          className={styles.MenuItem}
        >
          <DropdownMenu.CheckboxItemIndicator
            className={styles.CheckboxItemIndicator}
            keepMounted
          >
            <CheckIcon />
          </DropdownMenu.CheckboxItemIndicator>
          {hasPath && (
            <span className={styles.Path}>
              {column.displayName} <ChevronRightIcon />
            </span>
          )}
          <Icon icon={icon} />
          {label}
          {counts && (
            <span className={styles.End}>{counts.get(value) ?? 0}</span>
          )}
        </DropdownMenu.CheckboxItem>
      ))}
    </DropdownMenu.CheckboxGroup>
  )
}

/** How a field writes and reads each type of value. */
const fields: Record<
  string,
  { toText: (value: any) => string; toValue: (text: string) => unknown }
> = {
  text: { toText: String, toValue: String },
  number: { toText: String, toValue: Number },
  date: {
    // Sweden writes a day the way the field does: 2026-03-09.
    toText: (day: Date) => day.toLocaleDateString('sv'),
    toValue: (text) => new Date(`${text}T00:00`),
  },
}

interface FieldsProps {
  column: Column<any>
  filter?: FilterModel
  actions: DataTableFilterActions
  strategy?: FilterStrategy
  locale?: Locale
  /** Closes the menu it's in, on Enter. */
  onDone?: () => void
}

/** A field for the value of a text, number or date filter, or two for a range. */
function Fields({
  column,
  filter,
  actions,
  locale = 'en',
  onDone,
}: FieldsProps) {
  const { toText, toValue } = fields[column.type]!
  const [texts, setTexts] = useState(filter?.values.map(toText) ?? [''])
  const { delay, flush } = useDelay()
  const isText = column.type === 'text'
  const isRange = texts.length > 1
  const ends =
    column.type === 'number'
      ? (column as Column<any, 'number'>).getFacetedMinMaxValues()
      : undefined

  function change(next: string[]) {
    setTexts(next)
    // An empty field is no value yet, but the text of a filter can become empty.
    const isReady = !next.includes('') || (isText && filter)
    delay(() => isReady && actions.setFilterValue(column, next.map(toValue)))
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset can't be a grid everywhere
    <div
      role="group"
      aria-label={column.displayName}
      className={styles.Fields}
      onBlur={flush}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
        if (!(event.target instanceof HTMLInputElement)) return
        flush()
        onDone?.()
      }}
    >
      {!isText && (
        <div className={styles.Toggle}>
          {(['single', 'range'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={isRange === (kind === 'range')}
              onClick={() => {
                const text = texts[0] ?? ''
                change(kind === 'range' ? [text, text] : [text])
                flush()
              }}
            >
              {t(kind, locale)}
            </button>
          ))}
        </div>
      )}
      {texts.map((text, index) => {
        const label = t(isRange ? (index ? 'max' : 'min') : 'value', locale)
        const field = {
          value: text,
          onChange: (event: { target: HTMLInputElement }) =>
            change(
              texts.map((old, at) => (at === index ? event.target.value : old)),
            ),
        }
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the first field stays the first
          <Fragment key={index}>
            <label className={styles.Field}>
              {!isText && label}
              <input
                type={column.type}
                step="any"
                max={column.type === 'date' ? '9999-12-31' : undefined}
                placeholder={isText ? t('search', locale) : undefined}
                // biome-ignore lint/a11y/noAutofocus: people open a menu to type in it
                autoFocus={index === 0 && onDone !== undefined}
                {...field}
              />
            </label>
            {ends && (
              <input
                type="range"
                aria-label={label}
                min={ends[0]}
                max={ends[1]}
                {...field}
                value={text || ends[index]}
              />
            )}
          </Fragment>
        )
      })}
    </div>
  )
}

/** Runs a change half a second after the last one, or at once with `flush`. */
function useDelay() {
  const waiting = useRef<{ timer: number; run: () => void }>(undefined)
  const flush = useCallback(() => {
    const change = waiting.current
    waiting.current = undefined
    clearTimeout(change?.timer)
    change?.run()
  }, [])
  const delay = (run: () => void) => {
    clearTimeout(waiting.current?.timer)
    waiting.current = { run, timer: window.setTimeout(flush, 500) }
  }
  // Someone may close the menu within that half second.
  useEffect(() => flush, [flush])
  return { delay, flush }
}

export const Filter = {
  Provider,
  Root,
  Menu,
  Trigger,
  List,
  ListMobileContainer,
  Item,
  Subject,
  Operator,
  Value,
  Remove,
  Actions,
  FilterValueDateController: Fields,
  FilterValueNumberController: Fields,
  useFilterContext,
  useFilterItemContext,
}
