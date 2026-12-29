import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as MenuCore from '@bazza-ui/menu-core'
import { act, render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import * as ComboboxModule from '../../combobox/index.js'
import * as CommandMenuModule from '../../command-menu/index.js'
import * as ContextMenuModule from '../../context-menu/index.js'
import * as DropdownMenuModule from '../../dropdown-menu/index.js'
import * as SelectModule from '../../select/index.js'
import * as SuggestionMenuModule from '../../suggestion-menu/index.js'
import { ListboxStore } from '../listbox/store/ListboxStore.js'
import { SubmenuHandle } from './contexts/submenu-context.js'
import { useMaybeMenuSurfaceSettings } from './contexts/surface-settings-context.js'
import type { ItemDef, NodeDef } from './index.js'
import { CheckboxGroupStore } from './store/CheckboxGroupStore.js'
import { CheckboxSelectionStore } from './store/CheckboxSelectionStore.js'
import { FocusOwnerStore } from './store/FocusOwnerStore.js'
import { MenuTreeStore } from './store/MenuTreeStore.js'
import { OpenChainStore } from './store/OpenChainStore.js'
import { RadioGroupStore } from './store/RadioGroupStore.js'

// "Prop identity" in packages/react/AGENTS.md: every object, array and
// function prop of every part of the six menu families has one of four
// kinds, and a prop passed inline (a new object or function each render)
// costs nothing more than its kind says.
//
// - `callback`: called from a handler or an effect, never while rendering.
//   The part takes it through `useStableCallback` where it enters, and calls
//   the latest one.
// - `data`: plain data. The part takes it through `useStableValue` (or an
//   equal compare of its own), so an equal value is the same value.
// - `render-fn`: called while rendering. Its identity is kept, and its JSDoc
//   says to define it outside render or memoize it.
// - `identity`: the identity is the point (a ref, a handle, content, a
//   controlled value).
//
// For every `callback` and `data` prop, each part that takes it is rendered
// twice: with one value made once, and with a new equal value on every
// render. Its parent renders again three times, and the inline run must cost
// what the stable one does: the same commits of the whole tree, the same
// renders of every counted row and of the part itself, the same filter calls,
// the same settings at the root level and in an open submenu, the same
// placement passes, and the same calls into the engine's stores and
// controllers. The parts come from each family's namespace, and their props
// from apps/site/.types/types-meta.json (`bun run docs:type-gen`), which a test
// checks is up to date: an object, array or function prop missing from the
// table fails.

type Kind = 'callback' | 'data' | 'render-fn' | 'identity'

interface PropLine {
  readonly prop: string
  /** `Family.Part`, `*.Part` for each family's part, `*.*` for every part. */
  readonly parts: readonly string[]
  readonly kind: Kind
  /** Why a `render-fn` or `identity` prop keeps its identity. */
  readonly why?: string
  /** A new value equal to the last, for a `callback` or `data` prop. */
  readonly inline?: () => unknown
  /**
   * For a `callback` or `data` line canary (c05ee27a) already kept cheap
   * inline: why it did, so the line's test passing there isn't a hole.
   */
  readonly canary?: string
}

const noop = () => () => {}
const ROWS = [
  '*.Item',
  '*.LinkItem',
  '*.CheckboxItem',
  '*.RadioItem',
  '*.TreeItem',
]
const ROOTS = ['*.Root', '*.SubmenuRoot']

/** The first line that matches a part's prop is its line. */
const PROPS: readonly PropLine[] = [
  // ---- callback ----------------------------------------------------------
  {
    prop: 'onOpenChange',
    parts: ROOTS,
    kind: 'callback',
    canary: 'canary took it through useStableCallback already',
    inline: noop,
  },
  {
    prop: 'onOpenChangeComplete',
    parts: ROOTS,
    kind: 'callback',
    canary:
      "canary's roots kept it in their store's context callback, called when the close completes",
    inline: noop,
  },
  { prop: 'onHighlightChange', parts: ROOTS, kind: 'callback', inline: noop },
  {
    prop: 'getDismissExemptElements',
    parts: ['*.Root'],
    kind: 'callback',
    canary: 'canary read it through a ref when the event happened',
    inline: () => () => [],
  },
  {
    prop: 'getAriaResultsText',
    parts: ['SuggestionMenu.Root'],
    kind: 'callback',
    canary: 'canary read it through a ref when the results settled',
    inline: () => (count: number) => `${count} results`,
  },
  {
    prop: 'onValueChange',
    parts: [
      'Select.Root',
      'Combobox.Root',
      '*.Input',
      '*.CheckboxGroup',
      '*.CheckboxGroupValue',
      '*.RadioGroup',
      '*.RadioGroupValue',
    ],
    kind: 'callback',
    canary:
      "Select's and Combobox's fail on canary. The group parts took it through useStableCallback (GroupValueStore), and canary's Input only ran an effect again that did nothing (no pending search) and passed a new handler to its own element, which renders anyway",
    inline: noop,
  },
  {
    prop: 'onValuesChange',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'callback',
    inline: noop,
  },
  {
    prop: 'onInputValueChange',
    parts: ['Combobox.Root'],
    kind: 'callback',
    inline: noop,
  },
  {
    prop: 'onSearchChange',
    parts: ['*.Surface'],
    kind: 'callback',
    canary:
      "canary's engine Surface took it through useStableCallback, under Combobox.Surface's handler too",
    inline: noop,
  },
  {
    prop: 'onSelect',
    parts: [...ROWS, '*.SubpageBackItem'],
    kind: 'callback',
    canary:
      "Item, TreeItem and SubpageBackItem fail on canary. A LinkItem's only went into its element's click handler; a CheckboxItem's, a RadioItem's and Select's and Combobox's Item's register their select handler again on every render whatever its identity (the row object `usePopupMenuItem` returns is new each render), stable or not",
    inline: noop,
  },
  {
    prop: 'onCheckedChange',
    parts: ['*.CheckboxItem'],
    kind: 'callback',
    inline: noop,
  },
  {
    prop: 'onSelectAsync',
    parts: ['*.SubpageBackItem'],
    kind: 'callback',
    inline: () => async () => {},
  },
  // A number, or a function read through a ref when the popup is placed.
  {
    prop: 'sideOffset',
    parts: ['*.Positioner'],
    kind: 'callback',
    canary: 'canary read a function through a ref, depending only on its kind',
    inline: () => () => 4,
  },
  {
    prop: 'alignOffset',
    parts: ['*.Positioner'],
    kind: 'callback',
    canary: 'canary read a function through a ref, depending only on its kind',
    inline: () => () => 2,
  },
  // A boolean, a ref, or a function called as the popup opens or closes.
  {
    prop: 'initialFocus',
    parts: ['*.Popup'],
    kind: 'callback',
    inline: () => () => undefined,
  },
  {
    prop: 'finalFocus',
    parts: ['*.Popup'],
    kind: 'callback',
    inline: () => () => undefined,
  },

  // ---- data --------------------------------------------------------------
  {
    prop: 'deepSearch',
    parts: ['*.Surface'],
    kind: 'data',
    inline: () => ({ minLength: 1, sortGroups: true }),
  },
  {
    prop: 'collisionPadding',
    parts: ['*.Positioner'],
    kind: 'data',
    canary: 'canary compared its fields by hand',
    inline: () => ({ top: 8, bottom: 8 }),
  },
  {
    prop: 'collisionAvoidance',
    parts: ['*.Positioner'],
    kind: 'data',
    canary: 'canary compared its fields by hand',
    inline: () => ({ side: 'flip', align: 'shift' }),
  },
  {
    prop: 'collisionBoundary',
    parts: ['*.Positioner'],
    kind: 'data',
    inline: () => ({ x: 0, y: 0, width: 800, height: 600 }),
  },
  {
    prop: 'debug',
    parts: ['*.Root'],
    kind: 'data',
    canary: 'canary compared its fields by hand',
    inline: () => ({ logAimGuardEvents: false }),
  },
  // Compared element by element: an effect's dependencies.
  {
    prop: 'remeasureDependencies',
    parts: ['*.List'],
    kind: 'data',
    canary:
      "canary spread it into an effect's dependencies, compared element by element",
    inline: () => ['a', 1],
  },
  // Compared by value where the row registers (`keywordsKey`).
  {
    prop: 'keywords',
    parts: [
      ...ROWS,
      '*.SubpageBackItem',
      '*.SubpageTrigger',
      '*.SubmenuTrigger',
    ],
    kind: 'data',
    canary:
      'canary compared it by value where the row registers (`keywordsKey`)',
    inline: () => ['one', 'two'],
  },
  {
    prop: 'delay',
    parts: ['*.SubmenuTrigger'],
    kind: 'data',
    inline: () => ({ pointer: 100, keyboard: 100 }),
  },
  {
    prop: 'positional',
    parts: ['*.GroupValue'],
    kind: 'data',
    inline: () => ({ first: true, last: false }),
  },

  // ---- render-fn ---------------------------------------------------------
  {
    prop: 'filter',
    parts: ['*.Surface'],
    kind: 'render-fn',
    why: 'scores the rows as the list filters them, in render',
  },
  {
    prop: 'normalizeSearch',
    parts: ['*.Surface'],
    kind: 'render-fn',
    why: 'normalizes the search as the list filters, in render',
  },
  {
    prop: 'isItemEqualToValue',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'render-fn',
    why: 'each row calls it as it renders, to know whether it is selected',
  },
  {
    prop: 'itemToStringLabel',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'render-fn',
    why: 'the rows and the value call it as they render',
  },
  {
    prop: 'itemToStringValue',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'render-fn',
    why: 'the rows and the hidden inputs call it as they render',
  },
  {
    prop: 'getResolvedId',
    parts: ['*.Root'],
    kind: 'render-fn',
    why: "resolves the rows' ids as the menu tree resolves, in render; the resolver keeps the first render's",
  },
  {
    prop: 'anchor',
    parts: ['SuggestionMenu.Root'],
    kind: 'render-fn',
    why: 'called while rendering to measure the caret; an equal rect keeps the anchor',
  },
  {
    prop: 'children',
    parts: [
      '*.List',
      '*.Shortcut',
      'Select.ItemIndicator',
      'Select.Value',
      'SuggestionMenu.Root',
      'DropdownMenu.Root',
    ],
    kind: 'render-fn',
    why: "React nodes, or a function of the part's state called as it renders",
  },
  {
    prop: 'className',
    parts: ['*.*'],
    kind: 'render-fn',
    why: "a string, or a function of the part's state called as it renders",
  },
  {
    prop: 'style',
    parts: ['*.*'],
    kind: 'render-fn',
    why: "an object React compares as it renders the element, or a function of the part's state",
  },
  {
    prop: 'render',
    parts: ['*.*'],
    kind: 'render-fn',
    why: "an element, or a function of the part's props and state called as it renders",
  },

  // ---- identity ----------------------------------------------------------
  {
    prop: 'children',
    parts: ['*.*'],
    kind: 'identity',
    why: 'React nodes: the part renders what it is given',
  },
  {
    prop: 'getAriaSelectionText',
    parts: ['*.Root'],
    kind: 'identity',
    why: 'published on `PopupMenuContext` as given (surface-settings.test.tsx), so an inline one changes the settings: its JSDoc says to define it outside render or memoize it',
  },
  {
    prop: 'actionsRef',
    parts: ROOTS,
    kind: 'identity',
    why: 'a ref the root writes its actions into',
  },
  {
    prop: 'scrollContainerRef',
    parts: ['*.List'],
    kind: 'identity',
    why: 'a ref to the element that scrolls',
  },
  {
    prop: 'container',
    parts: ['*.Portal'],
    kind: 'identity',
    why: 'the element the popup is portaled into',
  },
  {
    prop: 'anchor',
    parts: ['*.Positioner'],
    kind: 'identity',
    why: 'what the popup is placed against (an element, a ref, a virtual anchor or a function read when placing), as in Base UI',
  },
  {
    prop: 'handle',
    parts: ['*.Root', '*.Trigger'],
    kind: 'identity',
    why: 'a handle stands for its menu',
  },
  {
    prop: 'payload',
    parts: ['*.Trigger'],
    kind: 'identity',
    why: 'what the trigger opens the menu with, handed to the consumer as given',
  },
  {
    prop: 'content',
    parts: ['*.Surface'],
    kind: 'identity',
    why: 'new content is new rows, by design (UI-831 makes it cheap)',
  },
  {
    prop: 'asyncContent',
    parts: ['*.Surface'],
    kind: 'identity',
    why: 'a loader config: what it loaded is kept by its identity (`loadedBy`), so a new one is a new loader',
  },
  {
    prop: 'orderedItems',
    parts: ['*.Surface'],
    kind: 'identity',
    why: "the rows' navigation order: a new array highlights its first row, which a value compare would change",
  },
  {
    prop: 'items',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'identity',
    why: "content: the rows' labels and keywords, looked up through a map built once per array",
  },
  {
    prop: 'items',
    parts: ROOTS,
    kind: 'identity',
    why: "a virtualized list's rows: new items are new rows",
  },
  {
    prop: 'virtualItems',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'identity',
    why: "a virtualized list's rows: new items are new rows",
  },
  {
    prop: 'value',
    parts: ['Select.Root', 'Combobox.Root', 'Select.Item', 'Combobox.Item'],
    kind: 'identity',
    why: 'a selection or an item value: compared with `isItemEqualToValue`, never field by field',
  },
  {
    prop: 'value',
    parts: ['*.CheckboxGroup', '*.CheckboxGroupValue'],
    kind: 'identity',
    why: 'the controlled checked values: the rows render the array the group holds',
  },
  {
    prop: 'values',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'identity',
    why: 'the controlled selection: compared with `isItemEqualToValue`, never field by field',
  },
  {
    prop: 'defaultValue',
    parts: ['Select.Root', 'Combobox.Root', '*.CheckboxGroup'],
    kind: 'identity',
    why: 'read on the first render only',
  },
  {
    prop: 'defaultValues',
    parts: ['Select.Root', 'Combobox.Root'],
    kind: 'identity',
    why: 'read on the first render only',
  },
]

// ============================================================================
// The parts, from each family's namespace, and their props from the docs
// ============================================================================

const FAMILIES = [
  'DropdownMenu',
  'ContextMenu',
  'CommandMenu',
  'SuggestionMenu',
  'Select',
  'Combobox',
] as const
type Family = (typeof FAMILIES)[number]

const MODULES: Record<Family, Record<string, any>> = {
  DropdownMenu: DropdownMenuModule,
  ContextMenu: ContextMenuModule,
  CommandMenu: CommandMenuModule,
  SuggestionMenu: SuggestionMenuModule,
  Select: SelectModule,
  Combobox: ComboboxModule,
}

/** A component: a React element type, not a class (a handle) or a helper. */
const isComponent = (value: unknown) =>
  (typeof value === 'object' && value !== null && '$$typeof' in value) ||
  (typeof value === 'function' &&
    !/^class[\s{]/.test(Function.prototype.toString.call(value)))

/** The docs name of a namespace's part: `Submenu` is `SubmenuRoot`. */
const docsName = (name: string) => (name === 'Submenu' ? 'SubmenuRoot' : name)

/**
 * Every part a family exports, as `Family.Part`: its namespace's, and a
 * component its module exports only by full name (`CommandMenuRadioGroupValue`).
 */
const PARTS: readonly string[] = FAMILIES.flatMap((family) => {
  const namespace = MODULES[family][family]
  const inNamespace = new Set(Object.values(namespace))
  const fromNamespace = Object.entries(namespace)
    .filter(([name, value]) => /^[A-Z]/.test(name) && isComponent(value))
    .map(([name]) => docsName(name))
  const byFullName = Object.entries(MODULES[family])
    .filter(
      ([name, value]) =>
        name.startsWith(family) &&
        name !== family &&
        isComponent(value) &&
        !inNamespace.has(value),
    )
    .map(([name]) => name.slice(family.length))
  return [...fromNamespace, ...byFullName].map((part) => `${family}.${part}`)
})

interface MetaType {
  kind: string
  definition?: string
  props?: Array<{ name: string; type: string }>
}

const SITE = join(import.meta.dirname, '../../../../../apps/site')
const readMeta = (file: string) =>
  JSON.parse(readFileSync(file, 'utf8'))['@bazza-ui/react'].types as Record<
    string,
    MetaType
  >
const meta = readMeta(join(SITE, '.types/types-meta.json'))

/** The docs' Props entry of `Family.Part`. */
const propsNameOf = (part: string) => `${part.replace('.', '')}Props`

/** Props in the docs that are no part's: the base both scroll arrows extend. */
const PROPS_WITHOUT_PART = new Set([
  'ComboboxScrollArrowProps',
  'ContextMenuScrollArrowProps',
  'DropdownMenuScrollArrowProps',
  'SelectScrollArrowProps',
])

/**
 * Names in a prop's type that are no object, array or function, and that the
 * docs' types don't define: Base UI's and menu-core's string unions, and a
 * boolean type parameter.
 */
const PLAIN_NAMES = new Set([
  'string',
  'number',
  'boolean',
  'true',
  'false',
  'undefined',
  'null',
  'Align',
  'Direction',
  'Multiple',
  'PlacementSide',
  'PopupMenuPositionerAlign',
  'Side',
])

/** `type` with the docs' own type aliases put in their place. */
function expandAliases(type: string, depth = 0): string {
  return type.replace(/[A-Za-z_]\w*/g, (name) => {
    const alias = meta[name]
    return alias?.kind === 'typealias' && alias.definition && depth < 5
      ? `(${expandAliases(alias.definition, depth + 1)})`
      : name
  })
}

/** Whether a prop's type has no object, array or function in it. */
function isPlain(type: string): boolean {
  const tokens = expandAliases(type)
    .replace(/'[^']*'|"[^"]*"/g, '')
    .match(/[A-Za-z_]\w*|=>|\[\]|\{/g)
  return (tokens ?? []).every((token) => PLAIN_NAMES.has(token))
}

/** Every part's object, array and function props. */
const OBJECT_PROPS: ReadonlyArray<{ part: string; prop: string }> =
  PARTS.flatMap((part) =>
    (meta[propsNameOf(part)]?.props ?? [])
      .filter((prop) => !isPlain(prop.type))
      .map((prop) => ({ part, prop: prop.name })),
  )

const matchesPart = (pattern: string, part: string) => {
  const [family, name] = part.split('.')
  const [patternFamily, patternName] = pattern.split('.')
  return (
    (patternFamily === '*' || patternFamily === family) &&
    (patternName === '*' || patternName === name)
  )
}

const lineFor = (part: string, prop: string) =>
  PROPS.find(
    (line) =>
      line.prop === prop && line.parts.some((p) => matchesPart(p, part)),
  )

describe('the prop identity table', () => {
  it("has the props of every part a family's namespace exports", () => {
    expect(PARTS.length).toBeGreaterThan(100)
    expect(PARTS.filter((part) => !meta[propsNameOf(part)])).toEqual([])
  })

  it("has a part for every family's Props in the docs", () => {
    const parts = new Set(PARTS.map(propsNameOf))
    const unlisted = Object.keys(meta).filter(
      (name) =>
        name.endsWith('Props') &&
        FAMILIES.some((family) => name.startsWith(family)) &&
        !parts.has(name) &&
        !PROPS_WITHOUT_PART.has(name),
    )
    expect(unlisted).toEqual([])
  })

  it('has a line for every object, array and function prop of every part', () => {
    const missing = OBJECT_PROPS.filter(
      ({ part, prop }) => !lineFor(part, prop),
    ).map(({ part, prop }) => `${part} ${prop}`)
    expect(missing).toEqual([])
  })

  it('has no line that no part reads', () => {
    const unused = PROPS.filter(
      (line) =>
        !OBJECT_PROPS.some(
          ({ part, prop }) =>
            prop === line.prop && lineFor(part, prop) === line,
        ),
    ).map((line) => `${line.prop} (${line.parts.join(', ')})`)
    expect(unused).toEqual([])
  })

  it('says why a render-fn or identity prop keeps its identity, and makes a new value of a callback or data prop', () => {
    for (const line of PROPS) {
      if (line.kind === 'render-fn' || line.kind === 'identity') {
        expect(line.why, line.prop).toBeTruthy()
      } else {
        expect(line.inline, line.prop).toBeTypeOf('function')
        expect(line.inline?.(), line.prop).not.toBe(line.inline?.())
      }
    }
  })

  // The table reads the generated file, so it must say what the source says.
  it("reads a types-meta.json that's up to date for the menu family's props", () => {
    const dir = mkdtempSync(join(tmpdir(), 'types-meta-'))
    try {
      const out = join(dir, 'types-meta.json')
      execFileSync(
        join(SITE, 'node_modules/.bin/tsx'),
        [
          'scripts/build-types-meta.ts',
          '--out',
          out,
          '--tsconfig',
          'tsconfig.json',
          '--pkg',
          '@bazza-ui/react=../../packages/react/src/docs-types-entry.ts',
        ],
        { cwd: SITE, stdio: 'ignore' },
      )
      const fresh = readMeta(out)
      const propsOf = (types: Record<string, MetaType>) =>
        Object.fromEntries(
          Object.entries(types)
            .filter(
              ([name]) =>
                name.endsWith('Props') &&
                FAMILIES.some((family) => name.startsWith(family)),
            )
            .map(([name, type]) => [
              name,
              (type.props ?? []).map((prop) => `${prop.name}: ${prop.type}`),
            ]),
        )
      expect(propsOf(meta)).toEqual(propsOf(fresh))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 120_000)
})

// ============================================================================
// What a render costs: commits, renders, filter calls, settings, placement
// passes and calls into the engine
// ============================================================================

const placement = vi.hoisted(() => ({
  setOptions: 0,
  last: undefined as unknown,
}))

// Each placement counts its option changes: a new options object places the
// popup again.
vi.mock('@bazza-ui/menu-core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@bazza-ui/menu-core')>()
  return {
    ...core,
    createPlacement: (...args: Parameters<typeof core.createPlacement>) => {
      const controller = core.createPlacement(...args)
      const setOptions = controller.setOptions.bind(controller)
      controller.setOptions = (options) => {
        placement.setOptions++
        placement.last = options
        setOptions(options)
      }
      return controller
    },
  }
})

/**
 * Counts calls to the methods of the engine's stores and controllers while
 * `counting.on`: the work a render does past rendering (a registration, a
 * synced setting, a controller told of new options).
 */
const counting = { on: false, calls: new Map<string, number>() }
const restores: Array<() => void> = []

beforeAll(() => {
  const classes = [
    ListboxStore,
    MenuTreeStore,
    CheckboxSelectionStore,
    CheckboxGroupStore,
    RadioGroupStore,
    FocusOwnerStore,
    OpenChainStore,
    SubmenuHandle,
    MenuCore.SubmenuController,
    MenuCore.LoaderManager,
    MenuCore.SelectionGestureController,
    MenuCore.AimGuardController,
  ].filter(Boolean) as Array<{ prototype: object }>
  const seen = new Set<object>()
  for (const cls of classes) {
    for (
      let proto: object | null = cls.prototype;
      proto && proto !== Object.prototype;
      proto = Object.getPrototypeOf(proto)
    ) {
      if (seen.has(proto)) continue
      seen.add(proto)
      const target = proto
      const owner = (target as { constructor: { name: string } }).constructor
        .name
      for (const name of Object.getOwnPropertyNames(target)) {
        const descriptor = Object.getOwnPropertyDescriptor(target, name)
        // `select` reads the state (a timer's read may land in the window
        // or not): it's no work.
        if (
          name === 'constructor' ||
          name === 'select' ||
          typeof descriptor?.value !== 'function' ||
          !descriptor.writable
        ) {
          continue
        }
        const original = descriptor.value as (...args: unknown[]) => unknown
        const key = `${owner}.${name}`
        Object.defineProperty(target, name, {
          ...descriptor,
          value: function counted(this: unknown, ...args: unknown[]) {
            if (counting.on) {
              counting.calls.set(key, (counting.calls.get(key) ?? 0) + 1)
            }
            return original.apply(this, args)
          },
        })
        restores.push(() => Object.defineProperty(target, name, descriptor))
      }
    }
  }
})

afterAll(() => {
  for (const restore of restores) restore()
})

/** A family's part: its namespace's, or the module's export by full name. */
function partOf(family: Family, part: string): React.ComponentType<any> {
  const module = MODULES[family]
  const name = part === 'SubmenuRoot' ? 'Submenu' : part
  const component = module[family][name] ?? module[`${family}${part}`]
  if (!component) throw new Error(`No ${family}.${part}`)
  return component
}

/** Families with data-first rows: their module exports `useDataList`. */
const isDataFirst = (family: Family) => 'useDataList' in MODULES[family]

const SEARCH = 'al'
/** A SuggestionMenu's caret, so its popup is placed. */
const caret = () => new DOMRect(10, 10, 1, 16)
const ROW_LABELS = ['Alpha', 'Alpine', 'Altitude']
const CHECKED = ['altogether']

/** Records a level's settings each time it renders. */
function SettingsProbe({ log }: { log: unknown[] }) {
  log.push(useMaybeMenuSurfaceSettings())
  return null
}

function DataRows({ family }: { family: Family }) {
  const { nodes, renderNode } = MODULES[family].useDataList()
  return <>{nodes.map(renderNode)}</>
}

/** The rows the test counts, made once: they render only when they must. */
function stableRows(
  family: Family,
  onRender: React.ProfilerOnRenderCallback,
): { content: NodeDef[] | undefined; rows: React.ReactNode } {
  const Item = partOf(family, 'Item')
  if (isDataFirst(family)) {
    const content: ItemDef[] = ROW_LABELS.map((label) => ({
      kind: 'item',
      value: label.toLowerCase(),
      render: ({ props }) => (
        <React.Profiler id={label} onRender={onRender}>
          <Item {...props}>{label}</Item>
        </React.Profiler>
      ),
    }))
    return { content, rows: <DataRows family={family} /> }
  }
  return {
    content: undefined,
    rows: ROW_LABELS.map((label) => (
      <React.Profiler key={label} id={label} onRender={onRender}>
        <Item value={label.toLowerCase()}>{label}</Item>
      </React.Profiler>
    )),
  }
}

type Props = Record<string, unknown>

/** Rows made once, in a group or a page the test renders inline. */
type InnerRows = Record<'CheckboxItem' | 'RadioItem' | 'Item', React.ReactNode>

function innerRows(
  family: Family,
  onRender: React.ProfilerOnRenderCallback,
): InnerRows {
  const row = (part: string) => {
    // CommandMenu's radio rows are data-first only: its RadioGroupValue
    // holds plain rows here.
    const name =
      part === 'RadioItem' && family === 'CommandMenu' ? 'Item' : part
    const Row = MODULES[family][family][name]
    if (!Row) return null
    return (
      <React.Profiler id="Altogether" onRender={onRender}>
        <Row value="altogether">Altogether</Row>
      </React.Profiler>
    )
  }
  return {
    CheckboxItem: row('CheckboxItem'),
    RadioItem: row('RadioItem'),
    Item: row('Item'),
  }
}

/** An open submenu's content, with a probe of its level's settings. */
function submenuContent(family: Family, settingsLog: unknown[]) {
  const [Portal, Positioner, Popup, Surface, List, Item] = [
    'Portal',
    'Positioner',
    'Popup',
    'Surface',
    'List',
    'Item',
  ].map((name) => partOf(family, name))
  return (
    <Portal>
      <Positioner>
        <Popup>
          <Surface>
            <List>
              <SettingsProbe log={settingsLog} />
              <Item value="nested">Nested</Item>
            </List>
          </Surface>
        </Popup>
      </Positioner>
    </Portal>
  )
}

/** The part with the inline prop, as a row or a group of rows in the list. */
function subjectRow(
  family: Family,
  part: string,
  props: Props,
  inner: InnerRows,
  submenuSettings: unknown[],
): React.ReactNode {
  const P = (name: string) => partOf(family, name)
  const Part = P(part)
  switch (part) {
    case 'Item':
    case 'CheckboxItem':
    case 'TreeItem':
      return (
        <Part value="also" {...props}>
          Also
        </Part>
      )
    case 'LinkItem':
      return (
        <Part href="#also" {...props}>
          Also
        </Part>
      )
    case 'SubpageTrigger':
      return (
        <Part targetPageId="other" {...props}>
          Also
        </Part>
      )
    case 'SubpageBackItem':
      // In the page `pageContent` opens.
      return <Part {...props}>Also</Part>
    case 'RadioItem': {
      const RadioGroup = P('RadioGroup')
      return (
        <RadioGroup defaultValue="altogether">
          <Part value="also" {...props}>
            Also
          </Part>
        </RadioGroup>
      )
    }
    case 'SubmenuRoot':
      // Open, so its own level's settings are read.
      return (
        <Part defaultOpen {...props}>
          {React.createElement(P('SubmenuTrigger'), null, 'Also')}
          {submenuContent(family, submenuSettings)}
        </Part>
      )
    case 'SubmenuTrigger': {
      const Submenu = P('SubmenuRoot')
      return (
        <Submenu>
          <Part {...props}>Also</Part>
        </Submenu>
      )
    }
    case 'GroupValue':
      return <Part {...props}>{inner.Item}</Part>
    case 'CheckboxGroup':
      return <Part {...props}>{inner.CheckboxItem}</Part>
    case 'CheckboxGroupValue':
      return (
        <Part value={CHECKED} {...props}>
          {inner.CheckboxItem}
        </Part>
      )
    case 'RadioGroup':
      return <Part {...props}>{inner.RadioItem}</Part>
    case 'RadioGroupValue':
      return (
        <Part value="altogether" {...props}>
          {inner.RadioItem}
        </Part>
      )
    default:
      throw new Error(`No row for ${family}.${part}`)
  }
}

/** A page of the popup, opened by the list's `All pages` row, around `rows`. */
function pageContent(family: Family, rows: React.ReactNode) {
  const [Subpage, Surface, List] = ['Subpage', 'Surface', 'List'].map((name) =>
    partOf(family, name),
  )
  return (
    <Subpage pageId="page">
      <Surface>
        <List>{rows}</List>
      </Surface>
    </Subpage>
  )
}

/** The parts the menu itself renders, each with its slot's props. */
const MENU_PARTS = new Set([
  'Root',
  'Positioner',
  'Popup',
  'Surface',
  'Input',
  'List',
])

interface MenuProps {
  family: Family
  slots: Partial<Record<string, Props>>
  content: NodeDef[] | undefined
  filter: (value: string, search: string) => number
  handle: unknown
  /** In the popup, after its Surface: a page. */
  beside: React.ReactNode
  /** What the menu is searched for. */
  search: string
  children: React.ReactNode
}

/** An open menu of `family`, searched for `search`. */
function Menu({
  family,
  slots,
  content,
  filter,
  handle,
  beside,
  search,
  children,
}: MenuProps) {
  const P = (name: string) => partOf(family, name)
  const [Root, Portal, Popup, Surface, List] = [
    P('Root'),
    P('Portal'),
    P('Popup'),
    P('Surface'),
    P('List'),
  ]
  // A Combobox searches its input's value, a SuggestionMenu its query.
  const ownSearch = family === 'Combobox' || family === 'SuggestionMenu'
  const Input = ownSearch ? null : P('Input')
  const popup = (
    <Popup {...slots.Popup}>
      <Surface
        content={content}
        filter={filter}
        defaultSearch={ownSearch ? undefined : search}
        {...slots.Surface}
      >
        {Input && <Input aria-label="Search" {...slots.Input} />}
        <List {...slots.List}>{children}</List>
      </Surface>
      {beside}
    </Popup>
  )
  const Positioner = family === 'CommandMenu' ? null : P('Positioner')
  const portal = (
    <Portal>
      {Positioner ? (
        <Positioner {...slots.Positioner}>{popup}</Positioner>
      ) : (
        popup
      )}
    </Portal>
  )
  const root = { defaultOpen: true, ...slots.Root }
  switch (family) {
    case 'DropdownMenu':
    case 'ContextMenu': {
      const Trigger = P('Trigger')
      return (
        <Root {...root}>
          <Trigger>Open</Trigger>
          {portal}
        </Root>
      )
    }
    case 'Select': {
      const [Trigger, Value] = [P('Trigger'), P('Value')]
      return (
        <Root {...root}>
          <Trigger>
            <Value placeholder="Pick" />
          </Trigger>
          {portal}
        </Root>
      )
    }
    case 'Combobox': {
      const ComboboxInput = P('Input')
      return (
        <Root defaultInputValue={search} {...root}>
          <ComboboxInput aria-label="Search" />
          {portal}
        </Root>
      )
    }
    case 'SuggestionMenu':
      return (
        <Root handle={handle} query={search} anchor={caret} {...root}>
          {portal}
        </Root>
      )
    default:
      return <Root {...root}>{portal}</Root>
  }
}

/**
 * Renders `family` with `part`'s `prop` from `value` (called each render),
 * then its parent again three times, and says what those renders cost.
 */
async function rerenderCost(
  family: Family,
  part: string,
  prop: string,
  value: () => unknown,
) {
  const renders = new Map<string, number>()
  const onRender: React.ProfilerOnRenderCallback = (id) => {
    renders.set(id, (renders.get(id) ?? 0) + 1)
  }
  let filterCalls = 0
  // Scores as the default filter would for these rows: by prefix.
  const filter = (row: string, search: string) => {
    filterCalls++
    return row.toLowerCase().startsWith(search.toLowerCase()) ? 1 : 0
  }
  const settings: unknown[] = []
  const submenuSettings: unknown[] = []
  const { content, rows } = stableRows(family, onRender)
  const settingsProbe = <SettingsProbe log={settings} />
  const handle =
    family === 'SuggestionMenu'
      ? SuggestionMenuModule.SuggestionMenu.createHandle()
      : undefined
  const inMenu = MENU_PARTS.has(part)
  const inner = innerRows(family, onRender)
  // A back row goes in a page, opened before the test counts.
  const inPage = part === 'SubpageBackItem'
  const PageTrigger = inPage ? partOf(family, 'SubpageTrigger') : null
  const pageTrigger = PageTrigger && (
    <PageTrigger targetPageId="page">All pages</PageTrigger>
  )

  function Harness(_: { tick: number }) {
    const props = { [prop]: value() }
    const subject = inMenu ? null : (
      <React.Profiler id="subject" onRender={onRender}>
        {subjectRow(family, part, props, inner, submenuSettings)}
      </React.Profiler>
    )
    return (
      <React.Profiler id="tree" onRender={onRender}>
        <Menu
          family={family}
          slots={inMenu ? { [part]: props } : {}}
          content={content}
          filter={filter}
          handle={handle}
          // A page or a submenu is opened with no search, then counted.
          search={inPage || part === 'SubmenuRoot' ? '' : SEARCH}
          beside={
            inPage &&
            pageContent(
              family,
              <>
                {inner.Item}
                {subject}
              </>,
            )
          }
        >
          {rows}
          {settingsProbe}
          {inPage ? pageTrigger : subject}
        </Menu>
      </React.Profiler>
    )
  }

  const { rerender, unmount } = render(<Harness tick={0} />)
  await waitFor(() => {
    for (const label of ROW_LABELS) {
      expect(renders.get(label), label).toBeGreaterThan(0)
    }
  })
  if (inPage) {
    act(() => screen.getByText('All pages').click())
    await screen.findByText('Also')
  }
  if (part === 'SubmenuRoot') {
    await screen.findByText('Nested')
    expect(submenuSettings.at(-1)).toBeTruthy()
  }
  await act(async () => {})
  await act(async () => {})
  expect(settings.at(-1)).toBeTruthy()

  const rendersBefore = new Map(renders)
  const filterCallsBefore = filterCalls
  const settingsSeen = settings.length
  const submenuSettingsSeen = submenuSettings.length
  const setOptionsBefore = placement.setOptions
  counting.calls.clear()
  counting.on = true
  try {
    for (let tick = 1; tick <= 3; tick++) {
      rerender(<Harness tick={tick} />)
      await act(async () => {})
    }
  } finally {
    counting.on = false
  }

  /** How many times a level's settings changed during the renders. */
  const changes = (log: unknown[], seen: number) =>
    log.slice(seen).filter((each, index) => each !== log[seen + index - 1])
      .length
  const cost = {
    renders: Object.fromEntries(
      [...renders]
        .map(([id, count]) => [id, count - (rendersBefore.get(id) ?? 0)])
        .sort(),
    ),
    filterCalls: filterCalls - filterCallsBefore,
    settingsChanges: changes(settings, settingsSeen),
    submenuSettingsChanges: changes(submenuSettings, submenuSettingsSeen),
    placements: placement.setOptions - setOptionsBefore,
    calls: Object.fromEntries([...counting.calls].sort()),
  }
  unmount()
  return cost
}

/** Each part of each `callback` and `data` line. */
const INLINE_CASES = OBJECT_PROPS.flatMap(({ part, prop }) => {
  const line = lineFor(part, prop)
  if (line?.kind !== 'callback' && line?.kind !== 'data') return []
  const [family, name] = part.split('.') as [Family, string]
  return [{ title: `${part} ${prop} (${line.kind})`, family, part: name, line }]
})

describe('a callback or data prop passed inline', () => {
  it.each(INLINE_CASES)('$title costs what a stable one does', async ({
    family,
    part,
    line,
  }) => {
    const inline = line.inline as () => unknown
    const made = inline()
    const stable = await rerenderCost(family, part, line.prop, () => made)
    // The stable run itself renders no counted row again, runs no search,
    // changes no settings and places nothing again. (Its commits and engine
    // calls are compared only: a Combobox commits once more, and some rows
    // register their select handler again on every render.)
    expect({
      rows: ROW_LABELS.map((label) => stable.renders[label] ?? 0),
      filterCalls: stable.filterCalls,
      settingsChanges: stable.settingsChanges,
      submenuSettingsChanges: stable.submenuSettingsChanges,
      placements: stable.placements,
    }).toEqual({
      rows: ROW_LABELS.map(() => 0),
      filterCalls: 0,
      settingsChanges: 0,
      submenuSettingsChanges: 0,
      placements: 0,
    })
    expect(await rerenderCost(family, part, line.prop, inline)).toEqual(stable)
  })
})

describe('a data prop changed in place', () => {
  it('a collisionPadding changed in place places the popup with its new value', async () => {
    const padding = { top: 8, bottom: 8 }
    function Harness(_: { tick: number }) {
      return (
        <DropdownMenuModule.DropdownMenu.Root defaultOpen>
          <DropdownMenuModule.DropdownMenu.Trigger>
            Open
          </DropdownMenuModule.DropdownMenu.Trigger>
          <DropdownMenuModule.DropdownMenu.Portal>
            <DropdownMenuModule.DropdownMenu.Positioner
              collisionPadding={padding}
            >
              <DropdownMenuModule.DropdownMenu.Popup>
                Content
              </DropdownMenuModule.DropdownMenu.Popup>
            </DropdownMenuModule.DropdownMenu.Positioner>
          </DropdownMenuModule.DropdownMenu.Portal>
        </DropdownMenuModule.DropdownMenu.Root>
      )
    }
    const { rerender, unmount } = render(<Harness tick={0} />)
    await screen.findByText('Content')
    await act(async () => {})
    const before = placement.setOptions
    rerender(<Harness tick={1} />)
    await act(async () => {})
    expect(placement.setOptions).toBe(before)

    padding.top = 16
    rerender(<Harness tick={2} />)
    await act(async () => {})
    expect(placement.setOptions).toBe(before + 1)
    expect(
      (placement.last as { collisionPadding: unknown }).collisionPadding,
    ).toEqual({ top: 16, bottom: 8 })
    unmount()
  })
})
