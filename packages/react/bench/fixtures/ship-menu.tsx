/**
 * Ship's menu primitives (`packages/ui/src/primitives/menu/menu.tsx` in Ship's
 * repo), ported for the fixtures: its `items` data, `toNodeDefs` (the ids it
 * gives each entry, its node definitions and their rows), `RowContent` and
 * `GroupLabel`, `VirtualRows` (every list virtualized, however short, every
 * item registered with the store), `MenuPopup` (a dropdown's popup and a
 * submenu's), `OpensOn` (opening a page by its path) and `referenceFilter`.
 *
 * Behaviour is copied, styling isn't: no StyleX, icons as empty marks, no
 * motion, no ⌥↵ (`more`), no loaders (`source` and `search` pages), no phone
 * layout. TanStack Virtual is replaced by a fixed-height virtualizer with the
 * same contract (Ship's row estimates as each row's height, 6 rows of
 * overscan, the first screen mounted on the first render, keyboard moves
 * scrolled to), since the package can't depend on it.
 */
import * as React from 'react'
import {
  type DisplayNode,
  isDisplayGroupNode,
  isDisplayRadioGroupNode,
  isDisplayRowNode,
  isDisplaySeparatorNode,
  type NodeDef,
  DropdownMenu as Parts,
  type RowRenderContext,
  useMaybeSubmenuContext,
  useMaybeSubpageStack,
  useSurfaceContext,
} from '../../src/dropdown-menu/index.js'
import { asWrapper } from './app-time.js'
import {
  type Density,
  forceOrderOf,
  HEIGHTS,
  referenceFilter,
  searchTextOf,
  slotHeight,
} from './menu-text.js'

// ─── The data ────────────────────────────────────────────────────────────────

export interface ActionEntry {
  readonly kind: 'item'
  readonly label: string
  readonly icon?: string
  readonly shortcut?: readonly string[]
  readonly onSelect?: () => void
  readonly key?: string
  readonly closeOnSelect?: boolean
  readonly disabled?: boolean
  readonly keywords?: readonly string[]
  readonly detail?: string
  readonly description?: string
  readonly meta?: string
  readonly current?: boolean
  /** Where it goes in a search's results, lowest first (Ship's `order`, the library's `forceOrder`). */
  readonly order?: number
  /** The lowest search score at which its `order` counts. */
  readonly orderMinScore?: number
}

export interface CheckboxEntry {
  readonly kind: 'checkbox'
  readonly label: string
  readonly checked: boolean | 'mixed'
  readonly onCheckedChange: (checked: boolean) => void
  readonly children?: readonly CheckboxEntry[]
  readonly icon?: string
  readonly detail?: string
  readonly meta?: string
  readonly disabled?: boolean
  readonly keywords?: readonly string[]
  readonly closeOnSelect?: boolean
}

export interface GroupEntry {
  readonly kind: 'group'
  readonly label?: string
  readonly items: readonly Entry[]
}

export interface SeparatorEntry {
  readonly kind: 'separator'
}

export interface SubmenuEntry {
  readonly kind: 'submenu'
  readonly label: string
  readonly icon?: string
  readonly items: readonly Entry[]
  readonly disabled?: boolean
  readonly keywords?: readonly string[]
  readonly maxHeight?: 'default' | 'none'
  readonly searchable?: boolean
  readonly searchPlaceholder?: string
  readonly onSearchChange?: (search: string) => void
  readonly empty?: false
  readonly onOpenChange?: (open: boolean) => void
  /**
   * Made up (the Filter fixture's nested property): its search box searches
   * its whole subtree, as the menu's own does. Ship's submenus search their
   * own rows only.
   */
  readonly searchesInside?: true
}

export interface PageEntry {
  readonly kind: 'page'
  readonly id?: string
  readonly label: string
  readonly icon?: string
  readonly items: readonly Entry[]
  readonly detail?: string
  readonly placeholder?: string
  readonly disabled?: boolean
  readonly keywords?: readonly string[]
  readonly prefix?: '#'
  readonly order?: number
  readonly orderMinScore?: number
  /**
   * `false`: a search from the menu it's in finds its row, not what's inside
   * it (Ship's `searchedInside`, the library's `includeInDeepSearch:
   * 'trigger-only'`).
   */
  readonly searchedInside?: boolean
}

export type Entry =
  | ActionEntry
  | CheckboxEntry
  | GroupEntry
  | SeparatorEntry
  | SubmenuEntry
  | PageEntry

// ─── Entries → node definitions ──────────────────────────────────────────────

export type { Density }
export { HEIGHTS, referenceFilter, searchTextOf }

export interface NodeDefOptions {
  readonly density: Density
  /** Renders a `page` entry's own surface: search box and list. */
  readonly renderPage?: (
    entry: PageEntry,
    content: NodeDef[],
    pageId: string,
  ) => React.ReactNode
}

const keywordsOf = (keywords: readonly string[] | undefined) =>
  keywords ? { keywords: [...keywords] } : {}

/** The keywords a row is searched by, as the floors search it too (`menu-text.ts`). */
const searchKeywordsOf = (entry: Entry) =>
  keywordsOf(searchTextOf(entry)?.keywords)

/** A one-key shortcut: picks the item while a menu (not a command menu) is open. */
const menuKey = (shortcut: readonly string[] | undefined) =>
  shortcut?.length === 1 && shortcut[0]?.length === 1 ? shortcut[0] : undefined

/** Ids for siblings under `path`, each from its name, a repeat by its count. */
const idsUnder = (
  path: string,
  names: readonly string[],
): readonly string[] => {
  const taken = new Map<string, number>()
  return names.map((name) => {
    const count = (taken.get(name) ?? 0) + 1
    taken.set(name, count)
    return `${path}.${name}${count === 1 ? '' : `~~${count}`}`
  })
}

/** A name of `kind` for `text`, in the characters a resolved id keeps. */
const named = (kind: string, text: string) => {
  let out = `${kind}-`
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at)
    const plain =
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57)
    out +=
      plain || code === 45
        ? String.fromCharCode(code)
        : code === 32
          ? '_'
          : `~${code.toString(16).padStart(4, '0')}`
  }
  return out
}

const nameOf = (entry: Entry): string => {
  switch (entry.kind) {
    case 'item':
      return entry.key === undefined
        ? named('item', entry.label)
        : named('key', entry.key)
    case 'page':
      return entry.id === undefined
        ? named('page', entry.label)
        : named('pageid', entry.id)
    case 'checkbox':
    case 'submenu':
      return named(entry.kind, entry.label)
    case 'group':
      return entry.label === undefined ? 'group' : named('group', entry.label)
    case 'separator':
      return 'separator'
  }
}

const withIds = <E extends Entry>(
  entries: readonly E[],
  path: string,
): readonly (readonly [E, string])[] => {
  const ids = idsUnder(path, entries.map(nameOf))
  return entries.map((entry, at) => [entry, ids[at] ?? path] as const)
}

interface PlacedCheckbox extends CheckboxEntry {
  readonly treeDepth?: number
}

/** A checkbox's `children` as rows of their own after it, at any depth. */
const withCheckboxTrees = (
  entries: readonly Entry[],
  path: string,
): readonly (readonly [Entry | PlacedCheckbox, string])[] => {
  const placed = (
    child: CheckboxEntry,
    depth: number,
    id: string,
  ): readonly (readonly [PlacedCheckbox, string])[] => {
    const { children = [], ...own } = child
    return [
      [{ ...own, treeDepth: depth } satisfies PlacedCheckbox, id] as const,
      ...withIds(children, id).flatMap(([grandchild, grandchildId]) =>
        placed(grandchild, depth + 1, grandchildId),
      ),
    ]
  }
  return withIds(entries, path).flatMap(
    ([entry, id]): readonly (readonly [Entry | PlacedCheckbox, string])[] => {
      if (entry.kind !== 'checkbox' || entry.children === undefined)
        return [[entry, id]]
      const { children, ...parent } = entry
      return [
        [parent, id],
        ...withIds(children, id).flatMap(([child, childId]) =>
          placed(child, 1, childId),
        ),
      ]
    },
  )
}

/** One segment of a node's resolved id, as the library encodes it. */
const resolvedSegment = (key: string) => {
  let out = ''
  for (let at = 0; at < key.length; at++) {
    const code = key.charCodeAt(at)
    const plain =
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      code === 46 ||
      code === 95 ||
      code === 126 ||
      code === 45
    out += plain
      ? String.fromCharCode(code)
      : `%${code.toString(16).padStart(4, '0')}`
  }
  return out
}

/** The pages to open, in turn, to reach the page whose `id` is `id`. */
export function pagePathOf(
  entries: readonly Entry[],
  id: string,
  path: string,
  within: readonly string[] = [],
): readonly string[] | undefined {
  for (const [entry, nodeId] of withCheckboxTrees(entries, path)) {
    if (entry.kind === 'page') {
      const keys = [...within, nodeId]
      const opened = keys.map(resolvedSegment).join('/')
      if (entry.id === id) return [opened]
      const inside = pagePathOf(entry.items, id, nodeId, keys)
      if (inside !== undefined) return [opened, ...inside]
    } else if (entry.kind === 'group') {
      const inside = pagePathOf(entry.items, id, nodeId, within)
      if (inside !== undefined) return inside
    }
  }
  return undefined
}

/** A page a prefix opens: the pages to open to reach it. */
export interface MenuPrefix {
  readonly prefix: string
  readonly path: readonly string[]
}

export const menuPrefixes = (
  root: readonly Entry[],
  path: string,
  entries: readonly Entry[] = root,
): readonly MenuPrefix[] =>
  entries.flatMap((entry): readonly MenuPrefix[] => {
    if (entry.kind === 'group') return menuPrefixes(root, path, entry.items)
    if (
      entry.kind !== 'page' ||
      entry.prefix === undefined ||
      entry.id === undefined ||
      entry.disabled === true
    )
      return []
    const pages = pagePathOf(root, entry.id, path)
    return pages === undefined ? [] : [{ prefix: entry.prefix, path: pages }]
  })

const rowClass = (density: Density) =>
  density === 'command' ? 'row row-command' : 'row'

/** `items` as node definitions, each id its entry's name under `path`. */
export function toNodeDefs(
  entries: readonly Entry[],
  path: string,
  options: NodeDefOptions,
): NodeDef[] {
  const { density } = options
  return withCheckboxTrees(entries, path).map(([entry, id]): NodeDef => {
    switch (entry.kind) {
      case 'item': {
        // In a command menu typing searches, so one-key shortcuts are hints.
        const key = density === 'menu' ? menuKey(entry.shortcut) : undefined
        const { onSelect } = entry
        return {
          kind: 'item',
          id,
          value: entry.label,
          disabled: entry.disabled ?? false,
          ...(onSelect ? { onSelect: () => onSelect() } : {}),
          ...(entry.closeOnSelect === false ? { closeOnClick: false } : {}),
          ...(key ? { shortcut: key } : {}),
          ...forceOrderOf(entry),
          ...searchKeywordsOf(entry),
          render: ({ props, context }) => (
            <Parts.Item {...props} className={rowClass(density)}>
              <RowContent
                icon={entry.icon}
                shortcut={entry.shortcut}
                context={context}
                detail={entry.detail}
                description={entry.description}
                current={entry.current ?? false}
                meta={entry.meta}
              >
                {entry.label}
              </RowContent>
            </Parts.Item>
          ),
        }
      }
      case 'checkbox': {
        const depth = (entry as PlacedCheckbox).treeDepth
        return {
          kind: 'checkbox-item',
          id,
          value: entry.label,
          checked: entry.checked === true,
          onCheckedChange: (next: boolean) => entry.onCheckedChange(next),
          closeOnClick: entry.closeOnSelect === true,
          disabled: entry.disabled ?? false,
          ...searchKeywordsOf(entry),
          render: ({ props, context }) => (
            <Parts.CheckboxItem {...props} className={rowClass(density)}>
              {entry.checked === 'mixed' ? <AnnouncedMixed /> : null}
              {depth === undefined || context.isDeepSearchResult ? null : (
                <span aria-hidden data-tree-depth={depth} />
              )}
              <RowContent
                checkbox={entry.checked}
                icon={entry.icon}
                detail={entry.detail}
                meta={entry.meta}
                context={context}
              >
                {entry.label}
              </RowContent>
            </Parts.CheckboxItem>
          ),
        }
      }
      case 'group':
        return {
          kind: 'group',
          id,
          ...(entry.label ? { label: entry.label } : {}),
          renderLabel: ({ props }) => (
            <GroupLabel {...props} label={entry.label} density={density} />
          ),
          nodes: toNodeDefs(entry.items, id, options),
        }
      case 'separator':
        return {
          kind: 'separator',
          id,
          render: ({ props }) => (
            <Parts.Separator {...props} className="separator" />
          ),
        }
      case 'submenu': {
        const childDefs = toNodeDefs(entry.items, id, options)
        return {
          kind: 'submenu',
          id,
          value: entry.label,
          disabled: entry.disabled ?? false,
          deepSearch: true,
          nodes: childDefs,
          ...searchKeywordsOf(entry),
          render: ({ props, context }) => (
            <Parts.Submenu>
              {entry.onOpenChange === undefined ? null : (
                <SubmenuOpenSignal onOpenChange={entry.onOpenChange} />
              )}
              <Parts.SubmenuTrigger
                {...props}
                // A submenu stays open until another row takes the highlight.
                closeOnPointerLeave={false}
                className={rowClass(density)}
              >
                <RowContent icon={entry.icon} context={context}>
                  {entry.label}
                </RowContent>
                <Parts.SubmenuTriggerIndicator className="caret">
                  <Mark name="caret-right" />
                </Parts.SubmenuTriggerIndicator>
              </Parts.SubmenuTrigger>
              <MenuPopup
                submenu
                content={childDefs}
                maxHeight={entry.maxHeight ?? 'default'}
                searchable={entry.searchable ?? false}
                {...(entry.searchPlaceholder === undefined
                  ? {}
                  : { searchPlaceholder: entry.searchPlaceholder })}
                {...(entry.onSearchChange === undefined
                  ? {}
                  : { onSearchChange: entry.onSearchChange })}
                {...(entry.empty === undefined ? {} : { empty: entry.empty })}
                {...(entry.searchesInside ? { searchesInside: true } : {})}
              />
            </Parts.Submenu>
          ),
        }
      }
      case 'page': {
        const childDefs = toNodeDefs(entry.items, id, options)
        const { renderPage } = options
        const inside = entry.searchedInside !== false
        return {
          kind: 'subpage',
          id,
          value: entry.label,
          disabled: entry.disabled ?? false,
          // Searching the root finds what's inside a page too, with the page
          // as its path; a page that asks first is found by its row alone.
          deepSearch: inside,
          includeInDeepSearch: inside ? true : 'trigger-only',
          ...forceOrderOf(entry),
          nodes: childDefs,
          ...searchKeywordsOf(entry),
          renderTrigger: ({ props, context }) => (
            <Parts.SubpageTrigger {...props} className={rowClass(density)}>
              <RowContent
                icon={entry.icon}
                context={context}
                detail={entry.detail}
              >
                {entry.label}
              </RowContent>
              <span className="caret">
                <Mark name="caret-right" />
              </span>
            </Parts.SubpageTrigger>
          ),
          renderContent: ({ pageId }) =>
            renderPage?.(entry, childDefs, pageId) ?? null,
        }
      }
      default: {
        // Every kind is handled above; a new one fails to compile here.
        const unhandled: never = entry
        return unhandled
      }
    }
  })
}

// ─── Rows ────────────────────────────────────────────────────────────────────

/** An icon's place: Ship draws an SVG; here an empty mark of its name. */
function Mark({ name }: { readonly name: string }) {
  return <span aria-hidden data-icon={name} />
}

/** A mixed checkbox row says so: `aria-checked="mixed"` on its row. */
function AnnouncedMixed() {
  const row = React.useRef<Element | null>(null)
  React.useLayoutEffect(() => {
    const at = row.current
    if (at === null) return
    at.setAttribute('aria-checked', 'mixed')
    return () =>
      at.setAttribute('aria-checked', String(at.hasAttribute('data-checked')))
  })
  return (
    <span
      hidden
      ref={(element) => {
        row.current = element?.closest('[role="menuitemcheckbox"]') ?? null
      }}
    />
  )
}

/** Icon, label (with its path when found by a deep search), detail and hints. */
function RowContent({
  children,
  context,
  icon,
  checkbox,
  shortcut,
  detail,
  description,
  meta,
  current = false,
}: {
  readonly children: React.ReactNode
  readonly context: RowRenderContext
  readonly icon?: string | undefined
  readonly checkbox?: boolean | 'mixed' | undefined
  readonly shortcut?: readonly string[] | undefined
  readonly detail?: string | undefined
  readonly description?: string | undefined
  readonly meta?: string | undefined
  readonly current?: boolean
}) {
  const crumbs = context.isDeepSearchResult ? context.breadcrumbs : []
  const label = (
    <span className="label">
      {crumbs.map((crumb, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a path's names can repeat; their place is their identity
        <React.Fragment key={at}>
          <span className="crumb">{crumb.value}</span>
          <span className="crumb-separator">
            <Mark name="chevron-right" />
          </span>
        </React.Fragment>
      ))}
      {children}
      {detail === undefined ? null : <span className="detail">{detail}</span>}
    </span>
  )
  return (
    <>
      {checkbox === undefined ? null : (
        <span className="icon">
          <span
            aria-hidden
            data-box={checkbox === 'mixed' ? 'mixed' : checkbox ? 'on' : 'off'}
          />
        </span>
      )}
      {icon ? (
        <span className="icon">
          <Mark name={icon} />
        </span>
      ) : null}
      {description === undefined ? (
        label
      ) : (
        <span className="described">
          {label}
          <span className="description">{description}</span>
        </span>
      )}
      {meta === undefined ? null : <span className="meta">{meta}</span>}
      {current ? (
        <span className="indicator">
          <Mark name="check" />
        </span>
      ) : null}
      {shortcut ? (
        <kbd aria-label={shortcut.join('+')}>
          {shortcut.map((key) => (
            <span key={key} aria-hidden>
              {key.toUpperCase()}
            </span>
          ))}
        </kbd>
      ) : null}
    </>
  )
}

export interface CommandMenuContext {
  readonly kind: string
  readonly title: string
}

/** What a command menu's commands are about, for its group headings. */
export const CommandContext = React.createContext<
  CommandMenuContext | undefined
>(undefined)

function GroupLabel({
  label,
  id,
  density = 'menu',
  context,
}: {
  readonly label?: string | undefined
  readonly id?: string
  readonly density?: Density
  /** The group named after the context's kind: "Chat · <title>". */
  readonly context?: CommandMenuContext | undefined
}) {
  if (!label) return null
  return (
    <Parts.GroupLabel
      {...(id ? { id } : {})}
      className={density === 'command' ? 'group-label command' : 'group-label'}
    >
      {context === undefined ? (
        label
      ) : (
        <>
          <span>{label}</span>
          <span aria-hidden>·</span>
          <span>{context.title}</span>
        </>
      )}
    </Parts.GroupLabel>
  )
}

/** Calls `onOpenChange` as the submenu it sits in opens and closes. */
function SubmenuOpenSignal({
  onOpenChange,
}: {
  readonly onOpenChange: (open: boolean) => void
}) {
  const open = useMaybeSubmenuContext()?.open ?? false
  const say = React.useRef(onOpenChange)
  React.useLayoutEffect(() => {
    say.current = onOpenChange
  })
  React.useEffect(() => {
    if (!open) return
    say.current(true)
    return () => say.current(false)
  }, [open])
  return null
}

// ─── Opening a page by its path ──────────────────────────────────────────────

const OPEN_TRIES = 30

export interface Opening {
  opened: number
  tries: number
  done: boolean
}

export const freshOpening = (): Opening => ({
  opened: 0,
  tries: 0,
  done: false,
})

/**
 * Opens the pages `path` names in turn, as choosing their rows would, once
 * each time the menu opens. A page registers a moment after its surface
 * mounts, so each is tried as the stack changes and once a frame, for a few.
 */
export function OpensOn({
  path,
  opening,
}: {
  readonly path: readonly string[]
  readonly opening: { current: Opening }
}) {
  const stack = useMaybeSubpageStack()
  const latest = React.useRef(stack)
  latest.current = stack
  React.useLayoutEffect(() => {
    const at = opening.current
    if (stack === null || at.done) return
    const last = at.opened === 0 ? null : (path[at.opened - 1] ?? null)
    const next = path[at.opened]
    if (
      stack.activePageId !== last ||
      next === undefined ||
      !stack.openPage(next)
    )
      return
    at.opened += 1
    at.tries = 0
    if (at.opened === path.length) at.done = true
  })
  React.useEffect(() => {
    let frame = 0
    const attempt = () => {
      const now = latest.current
      const at = opening.current
      if (now === null || at.done) return
      const on = now.activePageId
      const last = at.opened === 0 ? null : (path[at.opened - 1] ?? null)
      const before = at.opened < 2 ? null : (path[at.opened - 2] ?? null)
      const next = path[at.opened]
      if (on === last && next !== undefined && now.openPage(next)) {
        at.opened += 1
        at.tries = 0
        if (at.opened === path.length) at.done = true
      } else if ((on !== last && on !== before) || ++at.tries >= OPEN_TRIES) {
        // Somewhere it didn't go (the user's choice), or the page never came.
        at.done = true
      }
      if (!at.done) frame = requestAnimationFrame(attempt)
    }
    attempt()
    return () => cancelAnimationFrame(frame)
  }, [path, opening])
  return null
}

// ─── Virtualized rows ────────────────────────────────────────────────────────

type Row =
  | {
      readonly kind: 'node'
      readonly key: string
      readonly node: DisplayNode
      readonly groupId?: string
    }
  | {
      readonly kind: 'label'
      readonly key: string
      readonly groupId: string
      readonly label: string
    }
  | {
      readonly kind: 'separator'
      readonly key: string
      readonly node: DisplayNode
    }
  | { readonly kind: 'empty'; readonly key: string }

/** Flattens groups into heading and item rows. */
function toRows(
  nodes: readonly DisplayNode[],
  count: number,
  sayEmpty: boolean,
) {
  const rows: Row[] = []
  for (const node of nodes) {
    if (isDisplayGroupNode(node) || isDisplayRadioGroupNode(node)) {
      const def = node.node.def
      if (def.label)
        rows.push({
          kind: 'label',
          key: `${def.id}-label`,
          groupId: def.id,
          label: def.label,
        })
      for (const item of node.items) {
        rows.push({
          kind: 'node',
          key: item.node.id,
          node: item,
          groupId: def.id,
        })
      }
    } else if (isDisplaySeparatorNode(node)) {
      rows.push({ kind: 'separator', key: node.node.id, node })
    } else if (isDisplayRowNode(node)) {
      rows.push({ kind: 'node', key: node.node.id, node })
    }
  }
  if (count === 0 && sayEmpty) rows.push({ kind: 'empty', key: 'empty' })
  return rows
}

const OVERSCAN = 6

const slotKind = (row: Row | undefined) =>
  row === undefined || row.kind === 'node' ? 'row' : row.kind

/** A list element, with every row it holds for the bench to read. */
export interface BenchList extends HTMLElement {
  benchRows?: () => string[]
}

/**
 * A row as the bench records it: a heading as `# label`, a row as its value
 * after the branches it's under (`a › b › value`), a separator as `---`,
 * an empty list's words as `(empty)`. The floors describe theirs the same way.
 */
function describeRow(row: Row): string {
  if (row.kind === 'label') return `# ${row.label}`
  if (row.kind === 'separator') return '---'
  if (row.kind === 'empty') return '(empty)'
  const value = (row.node.node.def as { value?: string }).value ?? row.key
  const crumbs = isDisplayRowNode(row.node)
    ? row.node.context.breadcrumbs.map((crumb) => crumb.value)
    : []
  return [...crumbs, value].join(' › ')
}

/**
 * The visible rows, mounted as they scroll into view. Registers every item
 * with the store, so Home, End and the arrow keys reach rows that aren't
 * mounted, and scrolls to the highlighted row on keyboard moves.
 */
export function VirtualRows({
  density = 'menu',
  maxHeight = 'default',
  empty = 'No matches.',
}: {
  readonly density?: Density
  readonly maxHeight?: 'default' | 'none'
  readonly empty?: string | false
}) {
  const { nodes, renderNode, count, search } = Parts.useDataList()
  const { store } = useSurfaceContext()
  const heights = HEIGHTS[density]
  const viewport = React.useRef<HTMLDivElement>(null)
  // Ship's wrapper's own work, O(rows) on every search: timed apart from the
  // library's (`app-time.ts`).
  const rows = React.useMemo(
    () => asWrapper(() => toRows(nodes, count, empty !== false)),
    [nodes, count, empty],
  )
  const insetStart = rows.length === 0 || density === 'command' ? 0 : 4
  const insetEnd = rows.length === 0 ? 0 : density === 'command' ? 6 : 4
  const starts = React.useMemo(
    () =>
      asWrapper(() => {
        const out = new Float64Array(rows.length + 1)
        let at = insetStart
        rows.forEach((row, index) => {
          out[index] = at
          at += slotHeight(
            density,
            slotKind(row),
            index === 0 ? undefined : slotKind(rows[index - 1]),
          )
        })
        out[rows.length] = at + insetEnd
        return out
      }),
    [rows, density, insetStart, insetEnd],
  )
  const total = starts[rows.length] ?? 0
  const [scrollTop, setScrollTop] = React.useState(0)
  const [height, setHeight] = React.useState(heights.max)

  const indexAt = (offset: number) => {
    let low = 0
    let high = rows.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if ((starts[mid] ?? 0) <= offset) low = mid
      else high = mid - 1
    }
    return Math.max(0, low)
  }
  const first = Math.max(0, indexAt(scrollTop) - OVERSCAN)
  const last = Math.min(rows.length - 1, indexAt(scrollTop + height) + OVERSCAN)

  const scrollTo = React.useCallback((offset: number) => {
    const element = viewport.current
    if (element) element.scrollTop = offset
    setScrollTop(offset)
  }, [])

  // Back to the top whenever the search changes.
  const previousSearch = React.useRef(search)
  React.useEffect(() => {
    if (previousSearch.current === search) return
    previousSearch.current = search
    scrollTo(0)
  }, [search, scrollTo])

  React.useLayoutEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = () => {
      const shown = element.clientHeight
      if (shown > 0) setHeight(shown)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Tell the store about every item, mounted or not.
  const allItems = React.useMemo(
    () =>
      asWrapper(() =>
        rows.flatMap((row) =>
          row.kind === 'node' && isDisplayRowNode(row.node)
            ? [
                {
                  value: row.node.node.id,
                  disabled: Boolean(
                    (row.node.node.def as { disabled?: boolean }).disabled,
                  ),
                  ...keywordsOf(
                    (row.node.node.def as { keywords?: string[] }).keywords,
                  ),
                },
              ]
            : [],
        ),
      ),
    [rows],
  )
  // The bench reads every matched row from here (`benchRows`), not only the
  // mounted ones: in order, each after the branches it's under.
  React.useLayoutEffect(() => {
    const element = viewport.current as BenchList | null
    if (element) element.benchRows = () => rows.map(describeRow)
  }, [rows])
  React.useEffect(() => {
    store.setVirtualized(true)
    store.setVirtualItems(allItems)
    return () => {
      store.setVirtualized(false)
      store.setVirtualItems([])
    }
  }, [store, allItems])

  const rowIndexById = React.useMemo(
    () =>
      asWrapper(
        () =>
          new Map(
            rows.flatMap((row, index) =>
              row.kind === 'node' ? [[row.key, index] as const] : [],
            ),
          ),
      ),
    [rows],
  )
  const shown = React.useRef({ scrollTop, height })
  shown.current = { scrollTop, height }
  const onHighlightChange = React.useCallback(
    (id: string | null, index: number, details: { reason: string }) => {
      if (id === null || index < 0 || details.reason !== 'keyboard') return
      const rowIndex = rowIndexById.get(id)
      if (rowIndex === undefined) return
      queueMicrotask(() => {
        const { scrollTop: top, height: tall } = shown.current
        // A group's first row brings its heading into view with it.
        const heading = rows[rowIndex - 1]?.kind === 'label' ? rowIndex - 1 : -1
        const headingStart = heading < 0 ? undefined : (starts[heading] ?? 0)
        if (headingStart !== undefined && headingStart - insetStart < top) {
          scrollTo(headingStart)
          return
        }
        const start = starts[rowIndex] ?? 0
        const end = starts[rowIndex + 1] ?? start
        if (start < top) scrollTo(start)
        else if (end > top + tall) scrollTo(end - tall)
      })
    },
    [rowIndexById, rows, starts, insetStart, scrollTo],
  )
  React.useEffect(() => {
    store.setOnHighlightChange(onHighlightChange)
    return () => store.setOnHighlightChange(undefined)
  }, [store, onHighlightChange])
  React.useEffect(() => {
    store.setListRef(viewport as React.RefObject<HTMLElement | null>)
  }, [store])

  const mounted: React.ReactNode[] = []
  for (let index = first; index <= last; index++) {
    const row = rows[index]
    if (!row) continue
    mounted.push(
      <div
        key={row.key}
        data-index={index}
        data-virtual-row=""
        style={{ position: 'absolute', top: starts[index], left: 0, right: 0 }}
      >
        <RowView
          row={row}
          renderNode={renderNode}
          density={density}
          empty={empty === false ? '' : empty}
        />
      </div>,
    )
  }

  return (
    <div
      ref={viewport}
      className={maxHeight === 'none' ? 'viewport fit' : 'viewport'}
      data-density={density}
      // How many rows match (rows, not top-level nodes: a group's each count),
      // the bench's reading of a broad search and a narrow one.
      data-count={allItems.length}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div className="track" style={{ height: total, position: 'relative' }}>
        {mounted}
      </div>
    </div>
  )
}

function RowView({
  row,
  renderNode,
  density,
  empty,
}: {
  readonly row: Row
  readonly renderNode: (node: DisplayNode) => React.ReactNode
  readonly density: Density
  readonly empty: string
}) {
  const context = React.useContext(CommandContext)
  if (row.kind === 'empty') return <div className="empty">{empty}</div>
  if (row.kind === 'label') {
    return (
      <Parts.GroupValue groupId={row.groupId}>
        <GroupLabel
          label={row.label}
          density={density}
          context={
            density === 'command' && context?.kind === row.label
              ? context
              : undefined
          }
        />
      </Parts.GroupValue>
    )
  }
  if (row.kind === 'separator') return renderNode(row.node)
  const content = renderNode(row.node)
  return row.groupId ? (
    <Parts.GroupValue groupId={row.groupId}>{content}</Parts.GroupValue>
  ) : (
    content
  )
}

// ─── A dropdown's popup ──────────────────────────────────────────────────────

/** The floating list: surface, search box and virtualized rows. */
export function MenuPopup({
  content,
  searchPlaceholder = 'Search…',
  submenu = false,
  maxHeight = 'default',
  searchable = false,
  onSearchChange,
  empty,
  align = 'start',
  searchesInside = false,
}: {
  readonly content: NodeDef[]
  readonly searchPlaceholder?: string
  readonly submenu?: boolean
  readonly maxHeight?: 'default' | 'none'
  readonly searchable?: boolean
  readonly onSearchChange?: (search: string) => void
  readonly empty?: false
  readonly align?: 'start' | 'center' | 'end'
  /** A submenu searching its whole subtree (`SubmenuEntry.searchesInside`). */
  readonly searchesInside?: boolean
}) {
  // A search box with nothing under it says nothing: only one there is to show.
  const quiet = empty === false && searchable
  // A submenu torn down with the menu around it says "" here, as a menu does.
  const latestSearchChange = React.useRef(onSearchChange)
  latestSearchChange.current = onSearchChange
  React.useEffect(() => {
    if (!submenu) return
    return () => latestSearchChange.current?.('')
  }, [submenu])
  return (
    <Parts.Portal>
      <Parts.Positioner
        {...(submenu
          ? {
              side: 'right' as const,
              align: 'list-start' as const,
              sideOffset: 2,
            }
          : { side: 'bottom' as const, align, sideOffset: 4 })}
        className="positioner"
      >
        <Parts.Popup className="popup">
          <Parts.Surface
            content={content}
            clearSearchOnClose="after-exit"
            // A menu searches into its submenus too, and shows where a match lives.
            {...(submenu && !searchesInside
              ? {}
              : { deepSearch: { enabled: true, minLength: 2 } })}
            onSearchChange={(next: string) => onSearchChange?.(next)}
            filter={referenceFilter}
          >
            <div className="search">
              {/* The Input is always rendered: keys and filtering run through it. */}
              <Parts.Input
                hideUntilActive={!searchable}
                placeholder={searchPlaceholder}
                className="input"
              />
            </div>
            <Parts.List className="list">
              <VirtualRows
                maxHeight={maxHeight}
                {...(quiet ? { empty: false as const } : {})}
              />
            </Parts.List>
            {/* Mounted with the menu, so a screen reader hears it as it changes. */}
            <span role="status" className="spoken" />
          </Parts.Surface>
        </Parts.Popup>
      </Parts.Positioner>
    </Parts.Portal>
  )
}
