/**
 * The fixtures' data: one seeded generator for every size, so every run (and
 * every machine) sees the same chats, repos, pull requests and filter values.
 *
 * `1x` is what Ship holds for a heavy user today, read from Ship's code (see
 * each count's comment); `10x` and `100x` scale it to the brief's sizes:
 * ~50,000 chats across 20 devices, ~500 commands and pages 6 deep for the
 * command menu; ~30 properties of ~5,000 values each and ~200 ticked for the
 * Filter menu.
 */

export const SIZES = ['1x', '10x', '100x'] as const
export type Size = (typeof SIZES)[number]

export function isSize(value: string): value is Size {
  return (SIZES as readonly string[]).includes(value)
}

/** The rows of each family's typical menu (`bench/size/apps`) at each size. */
export const FAMILY_ROWS: Readonly<Record<Size, number>> = {
  '1x': 10,
  '10x': 100,
  '100x': 1000,
}

/** "Now" for every time the fixtures show, so no row's words depend on the clock. */
export const NOW = Date.UTC(2026, 11, 4, 12, 0, 0)

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** mulberry32: a small, fast PRNG with a 32-bit state. */
export function createRandom(seed: number) {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (max: number) => Math.floor(next() * max),
    pick: <T>(list: readonly T[]): T => {
      const value = list[Math.floor(next() * list.length)]
      if (value === undefined) throw new Error('pick from an empty list')
      return value
    },
    chance: (p: number) => next() < p,
  }
}

type Random = ReturnType<typeof createRandom>

const VERBS = [
  'Fix',
  'Add',
  'Refactor',
  'Remove',
  'Rename',
  'Move',
  'Speed up',
  'Document',
  'Test',
  'Retry',
  'Split',
  'Cache',
  'Debounce',
  'Migrate',
  'Review',
  'Wire up',
]
const THINGS = [
  'the sidebar filter',
  'chat titles',
  'the command menu',
  'pull request checks',
  'the composer',
  'device pairing',
  'alarm presets',
  'the diff viewer',
  'repo settings',
  'model picker',
  'release notes',
  'the updater',
  'worktree cleanup',
  'review comments',
  'the dashboard',
  'Linear sync',
  'npm watches',
  'push notifications',
  'the preview pane',
  'keyboard shortcuts',
]
const TAILS = [
  '',
  ' on Linux',
  ' in dark mode',
  ' after restart',
  ' for stacks',
  ' when offline',
  ' with no repo',
  ' on narrow windows',
  ' behind a flag',
  ' (follow-up)',
]
const WORDS = [
  'relay',
  'atlas',
  'harbor',
  'orbit',
  'cedar',
  'cobalt',
  'ember',
  'falcon',
  'meadow',
  'tundra',
  'canyon',
  'drift',
  'lumen',
  'nimbus',
  'pixel',
  'sonar',
  'vertex',
  'willow',
  'harrow',
  'kernel',
]
const PEOPLE = [
  'Ada Lovelace',
  'Grace Hopper',
  'Alan Turing',
  'Edsger Dijkstra',
  'Barbara Liskov',
  'Donald Knuth',
  'Margaret Hamilton',
  'Ken Thompson',
  'Radia Perlman',
  'Leslie Lamport',
  'Frances Allen',
  'John Backus',
]
const DEVICE_NAMES = ['Main MBP 16', 'Main MBP 14', 'Build box', 'Mac mini']
const PROVIDERS = [
  'Anthropic',
  'OpenAI',
  'Google',
  'xAI',
  'Mistral',
  'DeepSeek',
]
const MODEL_STEMS = [
  'Opus',
  'Sonnet',
  'Haiku',
  'Sol',
  'Luna',
  'Neon',
  'Flash',
  'Pro',
  'Mini',
  'Max',
]
const HARNESSES = ['claude-code', 'codex', 'opencode', 'antigravity']
const HARNESS_NAMES: Readonly<Record<string, string>> = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  antigravity: 'Antigravity',
}

function title(random: Random): string {
  return `${random.pick(VERBS)} ${random.pick(THINGS)}${random.pick(TAILS)}`
}

function numbered(stem: string, index: number) {
  return `${stem} ${String(index + 1).padStart(3, '0')}`
}

// ─── Command menu ────────────────────────────────────────────────────────────

export interface Device {
  readonly key: string
  readonly name: string
}

export interface RepoCopy {
  readonly id: string
  readonly device: Device
  readonly path: string
}

export interface RepoGroup {
  readonly key: string
  readonly name: string
  readonly copies: readonly RepoCopy[]
}

export interface Chat {
  readonly id: string
  readonly device: Device
  readonly title: string
  /** Its repo's name; `null` for a chat with no repo. */
  readonly repo: string | null
  readonly settledAt: number | null
  readonly activeAt: number
}

export interface PullRequest {
  readonly key: string
  readonly number: number
  readonly title: string
  readonly repo: string
  readonly author: string
  readonly standing: string
  readonly stack: string
}

export interface Stack {
  readonly id: string
  readonly title: string
  readonly prs: readonly PullRequest[]
}

export interface Model {
  readonly value: string
  readonly label: string
}

export interface Flag {
  readonly title: string
  readonly choices: readonly string[]
}

/** A page of settings: its sections, each a page of its own while `depth` lasts. */
export interface SettingsPage {
  readonly label: string
  readonly rows: readonly string[]
  readonly pages: readonly SettingsPage[]
}

export interface CommandKData {
  readonly size: Size
  readonly devices: readonly Device[]
  readonly groups: readonly RepoGroup[]
  /** Every chat on every device, the most recently active first (`mergedChatsToGoTo`). */
  readonly chats: readonly Chat[]
  /** The chat on screen: ⌘K's Chat group is its commands. */
  readonly chat: Chat
  readonly prs: readonly PullRequest[]
  /** The chat on screen's pull requests, as its corner card's stack rows offer them. */
  readonly chatPrs: readonly PullRequest[]
  /** Stacks Merge a stack… offers (every open one ready). */
  readonly mergeable: readonly Stack[]
  /** Stacks of the chat's repo, for Watch… › Pull requests…. */
  readonly stacks: readonly Stack[]
  readonly linearIssues: readonly string[]
  readonly npmPackages: readonly string[]
  /** What the chat on screen watches: Stop watching…'s rows. */
  readonly watching: readonly string[]
  readonly providers: readonly {
    readonly name: string
    readonly models: readonly Model[]
  }[]
  readonly flags: readonly Flag[]
  readonly settings: readonly SettingsPage[]
  readonly developerTools: readonly string[]
  readonly checks: readonly string[]
  /** How deep the deepest page goes. */
  readonly depth: number
}

interface CommandKShape {
  devices: number
  chats: number
  groups: number
  prs: number
  stacks: number
  /** How many of each list of commands (models, flags, settings, tools). */
  commands: number
  depth: number
}

// 1x: a heavy user today. Ship pairs a few devices (`DEVICE_NAMES`'s kind:
// two laptops and a build box); each lists its chats, a few hundred over
// months (Go to chat… lists every one, `mergedChatsToGoTo`); a dozen or so
// repos, most cloned on two devices; the Dashboard's open pull requests; a
// handful of models per provider (`modelCommandPage`); a dozen flags
// (`flagsPage`). Its deepest page is Watch… › Pull requests… (2).
const COMMAND_K_SHAPES: Readonly<Record<Size, CommandKShape>> = {
  '1x': {
    devices: 3,
    chats: 600,
    groups: 14,
    prs: 30,
    stacks: 8,
    commands: 1,
    depth: 2,
  },
  '10x': {
    devices: 8,
    chats: 6000,
    groups: 60,
    prs: 300,
    stacks: 40,
    commands: 3,
    depth: 4,
  },
  '100x': {
    devices: 20,
    chats: 50_000,
    groups: 150,
    prs: 3000,
    stacks: 200,
    commands: 8,
    depth: 6,
  },
}

function settingsTree(
  random: Random,
  label: string,
  depth: number,
  width: number,
): SettingsPage {
  return {
    label,
    rows: Array.from(
      { length: 4 + width },
      (_, index) => `${random.pick(WORDS)} ${index + 1}`,
    ),
    pages:
      depth <= 1
        ? []
        : Array.from({ length: 2 }, (_, index) =>
            settingsTree(
              random,
              `${label.replace(/…$/, '')} ${index + 1}…`,
              depth - 1,
              width,
            ),
          ),
  }
}

export function commandKData(size: Size): CommandKData {
  const shape = COMMAND_K_SHAPES[size]
  const random = createRandom(0xc0ffee)
  const devices = Array.from(
    { length: shape.devices },
    (_, index): Device => ({
      key: `device-${index + 1}`,
      name:
        DEVICE_NAMES[index] ??
        `${random.pick(WORDS)} box ${String(index + 1).padStart(2, '0')}`,
    }),
  )
  const groups = Array.from({ length: shape.groups }, (_, index): RepoGroup => {
    const name =
      index < WORDS.length
        ? (WORDS[index] ?? 'repo')
        : `${random.pick(WORDS)}-${index + 1}`
    const copies = devices
      .filter((_, at) => at === 0 || (at === 1 && index % 3 !== 0))
      .map(
        (device): RepoCopy => ({
          id: `${name}@${device.key}`,
          device,
          path: `/home/dev/repos/${name}`,
        }),
      )
    return { key: `group-${name}`, name, copies }
  })
  const chats = Array.from({ length: shape.chats }, (_, index): Chat => {
    const device = devices[index % devices.length] ?? devices[0]!
    const repo = random.chance(0.15) ? null : random.pick(groups).name
    const activeAt = NOW - index * 7 * MINUTE - random.int(5 * MINUTE)
    // A handful of chats say "zulu", a word nothing else has: the narrow search.
    const zulu = index % Math.floor(shape.chats / 5) === 3
    return {
      id: `chat-${index + 1}`,
      device,
      title: `${title(random)}${zulu ? ' (zulu)' : ''}`,
      repo,
      settledAt: random.chance(0.4) ? activeAt : null,
      activeAt,
    }
  })
  const prs = Array.from({ length: shape.prs }, (_, index): PullRequest => {
    const repo = random.pick(groups).name
    const number = 1200 + index * 3
    return {
      key: `pr:${repo}#${number}`,
      number,
      title: title(random),
      repo,
      author: random.pick(PEOPLE),
      standing: random.pick([
        'Ready to merge',
        'Checks failing',
        'Waiting on review',
        'Changes requested',
        'Draft',
      ]),
      stack: `${random.pick(VERBS)} ${random.pick(WORDS)}`,
    }
  })
  const stacks = Array.from({ length: shape.stacks }, (_, index): Stack => {
    const members = prs.slice(index * 3, index * 3 + 1 + (index % 3))
    return {
      id: `stack-${index + 1}`,
      title: members[0]?.stack ?? `Stack ${index + 1}`,
      prs: members,
    }
  })
  // The chat on screen: the newest in a repo with pull requests, so ⌘K has
  // its Repo, worktree and Pull requests groups.
  const chat =
    chats.find(
      (each) => each.repo !== null && prs.some((pr) => pr.repo === each.repo),
    ) ?? chats[0]!
  const providers = PROVIDERS.slice(
    0,
    Math.min(PROVIDERS.length, 3 + shape.commands),
  ).map((name, at) => ({
    name,
    models: Array.from({ length: 3 + 2 * shape.commands }, (_, index) => ({
      value: `${name.toLowerCase()}/${MODEL_STEMS[index % MODEL_STEMS.length]?.toLowerCase()}-${at}.${index}`,
      label: `${name} ${MODEL_STEMS[index % MODEL_STEMS.length]} ${Math.floor(index / MODEL_STEMS.length) + 4}.${at}`,
    })),
  }))
  const flags = Array.from({ length: 12 * shape.commands }, (_, index) => ({
    title: `${random.pick(['Show', 'Use', 'Try', 'Enable'])} ${random.pick(THINGS)} ${index + 1}`,
    choices: index % 4 === 0 ? ['Off', 'On', 'Beta'] : ['Off', 'On'],
  }))
  const settings = [
    'General…',
    'Devices…',
    'Models…',
    'Repos…',
    'Notifications…',
    'Keyboard…',
    'Appearance…',
    'Advanced…',
  ]
    .slice(0, 4 + Math.min(4, shape.commands))
    .map((label) =>
      settingsTree(random, label, shape.depth - 1, shape.commands),
    )
  return {
    size,
    devices,
    groups,
    chats,
    chat,
    prs,
    chatPrs: prs.filter((pr) => pr.repo === chat.repo).slice(0, 3),
    mergeable: stacks.filter((_, index) => index % 4 === 0),
    stacks: stacks.slice(0, Math.max(6, Math.floor(stacks.length / 2))),
    linearIssues: Array.from(
      { length: 20 * shape.commands },
      (_, index) => `SHIP-${400 + index} ${title(random)}`,
    ),
    npmPackages: Array.from(
      { length: 10 * shape.commands },
      (_, index) => `@${random.pick(WORDS)}/${random.pick(WORDS)}-${index + 1}`,
    ),
    watching: Array.from(
      { length: 2 + shape.commands },
      (_, index) =>
        `#${(prs[index]?.number ?? index).toString()} ${prs[index]?.title ?? ''}`,
    ),
    providers,
    flags,
    settings,
    developerTools: Array.from(
      { length: 6 * shape.commands },
      (_, index) =>
        `${random.pick(['Copy', 'Open', 'Reset', 'Dump', 'Inspect'])} ${random.pick(THINGS)} ${index + 1}`,
    ),
    checks: Array.from(
      { length: 8 * shape.commands },
      (_, index) =>
        `${random.pick(['build', 'test', 'lint', 'e2e'])} (${random.pick(WORDS)}) ${index + 1}`,
    ),
    depth: shape.depth,
  }
}

/** When a settled chat settled, in words, as `settledWords` says it. */
export function settledWords(at: number): string {
  const ago = NOW - at
  if (ago < HOUR) return `Settled ${Math.max(1, Math.round(ago / MINUTE))}m ago`
  if (ago < DAY) return `Settled ${Math.round(ago / HOUR)}h ago`
  return `Settled ${Math.round(ago / DAY)}d ago`
}

// ─── Filter menu ─────────────────────────────────────────────────────────────

/** One value to tick (`FilterOption`). */
export interface FilterValue {
  readonly value: string
  readonly label: string
  readonly detail?: string
  readonly keywords?: readonly string[]
  readonly children?: readonly FilterValue[]
  /** Its own value is a chat's too, beside its children's (a folder). */
  readonly holdsOwn?: true
  readonly inTree?: true
}

export interface FilterField {
  readonly field: string
  readonly label: string
  /** Plural, after a count: "3 statuses". */
  readonly noun: string
  readonly kind: 'one' | 'many' | 'time' | 'text'
  readonly values: readonly FilterValue[]
  /** What counts: "chats", or "reviews" for Reviews' own properties. */
  readonly counted: readonly [string, string]
  /**
   * Made up, at 10x and 100x: values in submenus nested 6 levels deep (the
   * property's own and 5 below it), where Ship's values are one submenu's.
   */
  readonly nested?: readonly NestedGroup[]
}

/** A submenu of a nested property: its own submenus, or the values it holds. */
export interface NestedGroup {
  readonly label: string
  readonly groups?: readonly NestedGroup[]
  readonly values?: readonly FilterValue[]
}

/** Every value under nested groups, at any depth. */
export const nestedValues = (
  groups: readonly NestedGroup[],
): readonly FilterValue[] =>
  groups.flatMap((group) => [
    ...(group.values ?? []),
    ...nestedValues(group.groups ?? []),
  ])

export interface FilterData {
  readonly size: Size
  readonly groups: readonly {
    readonly label: string
    readonly fields: readonly FilterField[]
  }[]
  /** How many chats each value keeps, by `field:value`; 0 when missing. */
  readonly counts: ReadonlyMap<string, number>
  /** The values ticked as the menu opens, by field. */
  readonly ticked: ReadonlyMap<string, readonly string[]>
}

interface FilterShape {
  /** Values of each field whose values are the user's (not fixed). */
  values: number
  /** Properties beyond Ship's, as a heavier workspace would have. */
  extra: number
  ticked: number
  /** The made-up nested property: submenus at each level, values in the deepest. */
  nested?: { fan: number; values: number }
}

/** The made-up nested property's levels below its own submenu. */
const NESTED_LEVELS = ['Region', 'District', 'Block', 'Street', 'Lot'] as const

// 1x: Ship's sidebar Filter (`filterFields.ts`): 18 properties in 7 groups,
// Reviews' three included (offered while there's a review request); the
// fixed ones with Ship's own values, the user's (devices, repositories,
// folders, harnesses, models, people) at a heavy user's counts.
const FILTER_SHAPES: Readonly<Record<Size, FilterShape>> = {
  '1x': { values: 0, extra: 0, ticked: 2 },
  '10x': {
    values: 500,
    extra: 6,
    ticked: 20,
    nested: { fan: 2, values: 16 },
  },
  '100x': {
    values: 5000,
    extra: 12,
    ticked: 200,
    nested: { fan: 3, values: 20 },
  },
}

const fixed = (
  pairs: readonly (readonly [string, string])[],
): readonly FilterValue[] => pairs.map(([value, label]) => ({ value, label }))

const NONE = '__none__'

const none = (label: string): FilterValue => ({ value: NONE, label })

const TIME_PRESETS = ['15 minutes', '1 hour', '1 day', '1 week', '30 days']

/**
 * Area, made up: a property whose values nest 6 submenus deep (Area, then
 * Region, District, Block, Street and Lot), `fan` submenus at each level and
 * `values` units in each Lot, a few of them "zulu".
 */
function areaField(shape: { fan: number; values: number }): FilterField {
  let unit = 0
  const level = (depth: number, path: string): NestedGroup[] =>
    Array.from({ length: shape.fan }, (_, index) => {
      const at = `${path}${path ? '.' : ''}${index + 1}`
      const label = `${NESTED_LEVELS[depth]} ${at}`
      if (depth < NESTED_LEVELS.length - 1)
        return { label, groups: level(depth + 1, at) }
      return {
        label,
        values: Array.from({ length: shape.values }, () => {
          unit++
          return {
            value: `unit-${unit}`,
            label: `Unit ${unit}${unit % 331 === 5 ? ' zulu' : ''}`,
          }
        }),
      }
    })
  return {
    field: 'area',
    label: 'Area',
    noun: 'units',
    kind: 'one',
    values: [],
    counted: ['chat', 'chats'],
    nested: level(0, ''),
  }
}

export function filterData(size: Size): FilterData {
  const shape = FILTER_SHAPES[size]
  const random = createRandom(0xf1173)
  // A list of the user's own values: `base` at 1x, `shape.values` beyond.
  const many = (
    base: number,
    make: (index: number) => FilterValue,
  ): readonly FilterValue[] => {
    const length = shape.values === 0 ? base : shape.values
    return Array.from({ length }, (_, index) => {
      const value = make(index)
      // Two of each list say "zulu", a word nothing else has: the narrow search.
      return index === 2 || index === length - 3
        ? { ...value, label: `${value.label} zulu` }
        : value
    })
  }
  const chats = ['chat', 'chats'] as const
  const reviews = ['review', 'reviews'] as const
  const field = (
    id: string,
    label: string,
    noun: string,
    kind: FilterField['kind'],
    values: readonly FilterValue[],
    counted: readonly [string, string] = chats,
  ): FilterField => ({ field: id, label, noun, kind, values, counted })
  const devices = many(3, (index) => ({
    value: `device-${index + 1}`,
    label: DEVICE_NAMES[index] ?? numbered('Device', index),
    ...(index === 0 ? { detail: 'This device' } : {}),
  }))
  const repos = [
    none('No repository'),
    ...many(14, (index) => ({
      value: `repo-${index + 1}`,
      label:
        index < WORDS.length ? (WORDS[index] ?? '') : numbered('repo', index),
    })),
  ]
  const folder = (index: number, depth: number): FilterValue => ({
    value: `folder-${index + 1}-${depth}`,
    label: `${WORDS[index % WORDS.length]} ${depth > 0 ? 'sub' : ''}folder ${index + 1}`,
    inTree: true,
    holdsOwn: true,
    ...(depth === 0 && index % 3 === 0
      ? {
          children: [folder(index + 1000, 1), folder(index + 2000, 1)],
        }
      : {}),
  })
  const folders = [
    none('Not in Favorites'),
    { value: 'favorites-top', label: 'Favorites, no folder' },
    ...many(6, (index) => folder(index, 0)),
  ]
  const harnesses = [
    none('No harness yet'),
    ...many(HARNESSES.length, (index) => {
      const key = HARNESSES[index] ?? `harness-${index + 1}`
      return {
        value: key,
        label: HARNESS_NAMES[key] ?? numbered('Harness', index),
      }
    }),
  ]
  const models = [
    none('No model yet'),
    ...many(10, (index) => {
      const label = `${PROVIDERS[index % PROVIDERS.length]} ${MODEL_STEMS[index % MODEL_STEMS.length]} ${Math.floor(index / 10) + 4}`
      const key = label.toLowerCase().replaceAll(' ', '-')
      // Run in several harnesses: a tree of them (`modelOption`).
      if (index % 4 === 0) {
        return {
          value: key,
          label,
          children: HARNESSES.slice(0, 2).map((harness) => ({
            value: `${key}@${harness}`,
            label: `via ${HARNESS_NAMES[harness]}`,
            keywords: [label, HARNESS_NAMES[harness] ?? harness],
          })),
        }
      }
      const harness = HARNESSES[index % HARNESSES.length] ?? 'codex'
      return {
        value: `${key}@${harness}`,
        label,
        keywords: [HARNESS_NAMES[harness] ?? harness],
      }
    }),
  ]
  const people = many(6, (index) => ({
    value: `person-${index + 1}`,
    label: PEOPLE[index] ?? numbered('Person', index),
    keywords: [`user${index + 1}`],
  }))
  const times = [
    ...TIME_PRESETS.map((preset) => ({
      value: `below:${preset}`,
      label: `Within ${preset}`,
    })),
    ...TIME_PRESETS.map((preset) => ({
      value: `above:${preset}`,
      label: `Older than ${preset}`,
    })),
  ]
  const groups: { label: string; fields: FilterField[] }[] = [
    {
      label: 'Status',
      fields: [
        field(
          'status',
          'Status',
          'statuses',
          'one',
          fixed([
            ['needs', 'Needs you'],
            ['working', 'Working'],
            ['waiting', 'Waiting'],
            ['idle', 'Idle'],
            ['parked', 'Parked'],
            ['snoozed', 'Snoozed'],
            ['settled', 'Settled'],
          ]),
        ),
        field('need', 'Needs you for', 'reasons', 'one', [
          none("Doesn't need you"),
          ...fixed([
            ['question', 'Question'],
            ['permission', 'Permission ask'],
            ['action', 'Linear issue to create'],
            ['draft', 'Send to approve'],
            ['model', 'Model to choose'],
            ['failed', 'Failure'],
            ['reply', 'Reply'],
            ['woke', 'Woke from a snooze'],
          ]),
        ]),
        field('waitingOn', 'Waiting on', 'things', 'one', [
          none('Nothing'),
          ...fixed([
            ['subagents', 'Subagents'],
            ['shells', 'Shells'],
            ['pr', 'Pull request'],
            ['watch', 'Something it watches'],
            ['requests', 'Requests it sent'],
          ]),
        ]),
      ],
    },
    {
      label: 'Agents',
      fields: [
        field('subagents', 'Subagents', 'states', 'many', [
          none('No subagents'),
          ...fixed([
            ['working', 'Working'],
            ['finished', 'Finished'],
            ['failed', 'Failed'],
            ['stopped', 'Stopped'],
          ]),
        ]),
        field('harness', 'Harness', 'harnesses', 'one', harnesses),
        field('model', 'Model', 'models', 'one', models),
        field(
          'permission',
          'Permission mode',
          'modes',
          'one',
          fixed([
            ['full', 'Full access'],
            ['ask', 'Ask first'],
          ]),
        ),
        field(
          'startedBy',
          'Started by',
          'starters',
          'one',
          fixed([
            ['you', 'You'],
            ['chat', 'Another chat'],
          ]),
        ),
      ],
    },
    {
      label: 'Place',
      fields: [
        field('device', 'Device', 'devices', 'one', devices),
        field('repo', 'Repository', 'repositories', 'one', repos),
        field('folder', 'Favorites', 'folders', 'one', folders),
        ...(shape.nested === undefined ? [] : [areaField(shape.nested)]),
      ],
    },
    {
      label: 'Pull request',
      fields: [
        field('pr', 'Pull request', 'standings', 'one', [
          none('No pull request'),
          ...fixed([
            ['conflicts', 'Conflicts'],
            ['failing', 'Checks failing'],
            ['changes', 'Changes requested'],
            ['ready', 'Ready to merge'],
            ['approved', 'Approved'],
            ['unrequested', 'No reviewer yet'],
            ['waiting', 'Waiting on review'],
            ['running', 'Checks running'],
            ['draft', 'Draft'],
            ['merged', 'Merged'],
            ['closed', 'Closed'],
          ]),
        ]),
        field('watching', 'Watching', 'sources', 'many', [
          none('Nothing'),
          ...fixed([
            ['pull_request', 'Pull request'],
            ['stack', 'Stack'],
            ['npm', 'npm package'],
            ['linear', 'Linear issue'],
          ]),
        ]),
      ],
    },
    {
      label: 'Reviews',
      fields: [
        field(
          'reviewStatus',
          'Review status',
          'statuses',
          'one',
          fixed([
            ['you', 'Waiting on you'],
            ['them', 'Waiting on them'],
            ['done', 'Done'],
          ]),
          reviews,
        ),
        field('requestedBy', 'Requested by', 'people', 'one', people, reviews),
        field(
          'yourReview',
          'Your review',
          'reviews',
          'many',
          [
            none('Not reviewed yet'),
            ...fixed([
              ['approved', 'Approved'],
              ['changes', 'Changes requested'],
              ['commented', 'Commented'],
            ]),
          ],
          reviews,
        ),
      ],
    },
    {
      label: 'Time',
      fields: [
        field('lastActivity', 'Last activity', 'times', 'time', times),
        field('created', 'Created', 'times', 'time', times),
      ],
    },
    {
      label: 'Content',
      fields: [field('title', 'Title', 'titles', 'text', [])],
    },
  ]
  // Beyond Ship's own: the properties a bigger workspace adds (Linear's),
  // each with the user's own values.
  const EXTRA = [
    'Label',
    'Team',
    'Project',
    'Milestone',
    'Assignee',
    'Cycle',
    'Customer',
    'Component',
    'Environment',
    'Release',
    'Owner',
    'Area',
  ]
  if (shape.extra > 0) {
    groups.push({
      label: 'Workspace',
      fields: EXTRA.slice(0, shape.extra).map((label) =>
        field(
          label.toLowerCase(),
          label,
          `${label.toLowerCase()}s`,
          'one',
          many(0, (index) => ({
            value: `${label.toLowerCase()}-${index + 1}`,
            label: `${label} ${random.pick(WORDS)} ${index + 1}`,
          })),
        ),
      ),
    })
  }
  const counts = new Map<string, number>()
  const leaves = (value: FilterValue): FilterValue[] =>
    value.children === undefined
      ? [value]
      : [...(value.holdsOwn ? [value] : []), ...value.children.flatMap(leaves)]
  const all = groups.flatMap((group) => group.fields)
  for (const each of all) {
    for (const value of [
      ...each.values.flatMap(leaves),
      ...nestedValues(each.nested ?? []),
    ]) {
      // About a third of a field's values keep no chat: folded behind "Show …".
      if (random.chance(0.35)) continue
      counts.set(`${each.field}:${value.value}`, 1 + random.int(40))
    }
  }
  // Ticked: spread over the fields with values to tick.
  const ticked = new Map<string, string[]>()
  const tickable = all.filter(
    (each) =>
      each.kind !== 'text' && each.kind !== 'time' && each.values.length > 1,
  )
  for (let index = 0; index < shape.ticked; index++) {
    const each = tickable[(index * 7) % tickable.length]!
    const options = each.values.flatMap(leaves)
    const value = options[(index * 13 + 1) % options.length]!
    const list = ticked.get(each.field) ?? []
    if (!list.includes(value.value)) list.push(value.value)
    ticked.set(each.field, list)
  }
  return { size, groups, counts, ticked }
}
