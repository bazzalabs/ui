/**
 * Measures the menu family's boot and interaction cost, in a production
 * build in Chromium, on each family's typical menu (`bench/size/apps`, at
 * 10, 100 and 1,000 rows), on Ship's ⌘K and Filter menu (`bench/fixtures`,
 * at 1x, 10x and 100x), on `deep-search-scaling` (the same ~50,000 leaves
 * wide, balanced and deep, as nested submenus and as nested subpages,
 * `scaling.tsx`), and on each one's floor app (`bench/boot/floors`: the same
 * DOM by hand, no library parts, the same matching work).
 *
 * Each step runs from its input event to the paint after the last change it
 * caused (settled); a step that shows a popup also records, apart, the first
 * paint with the popup placed and visible (`… (visible)`), and settles no
 * sooner. A recorded key step sends only the key-down while it's timed, and
 * the key-up once it has settled (`keyStep`). After every step, recorded or
 * not, a quiet window fails the run on any later change (`harness.ts`).
 *
 * - eval: importing the target's bundle (compile and evaluate every module);
 * - mount 100: 100 closed menus (their triggers) rendered;
 * - open: ⌘K (Ctrl+K off a Mac) for `command-k`, a click (a right click,
 *   `@` typed) for the rest; open on page: `command-k` opened straight onto
 *   Watch…;
 * - push page / pop page: `command-k`'s Go to chat… opened (Enter) and left
 *   (Backspace);
 * - submenu: `filter`'s Repository submenu opened (the pointer onto its row);
 *   submenu search 1–3: each key of "rel" in its own search (its own rows);
 *   tick: a value ticked in it (Enter);
 * - close: Escape;
 * - deep search, each key of a broad query (most leaves match) and a narrow
 *   one ("zul": a handful match), typed at the root (`command-k`'s first
 *   page: every page; `filter`'s root: every property's values; a scaling
 *   tree's root: every leaf) and in `filter`'s depth-2 submenu Area › Region 1
 *   (its subtree; 10x and 100x only). `command-k` and `filter` search inside
 *   from the second letter, as Ship's do; the scaling trees from the first.
 *
 *   bun run bench:boot -- --targets=command-k,filter --sizes=1x,10x,100x --throttle=1,4 --loops=10 --json=out.json
 *
 * Each loop is a fresh page: the bundle compiled anew, every menu mounted
 * anew. One warm-up loop is dropped; a target whose loop takes long is held
 * to fewer loops (`BUDGET_MS`), which the output says. It prints p50 with p95
 * (or, under 20 loops, min–max), each target with its floor app under it,
 * how many rows each search matched, and how much of each fixture step was
 * Ship's app logic and Ship's virtualized list, which the floors share or
 * stand in for. It fails when a floor matches a different number of rows
 * than its target, lists them in another order, or roles its rows
 * differently, and before anything runs when the floors' frozen scorer no
 * longer agrees with the library's (`floors/frozen-scorer-check.ts`).
 * `--json` writes it all.
 */
import { availableParallelism, loadavg } from 'node:os'
import { chromium, type Page } from 'playwright'
import { isSize, SIZES, type Size } from '../fixtures/data.js'
import { checkFrozenScorer } from './floors/frozen-scorer-check.js'
import {
  buildBundles,
  checkLateWork,
  installTracker,
  keyStep,
  loadTarget,
  mount,
  prepare,
  ROWS,
  type Scenario,
  type StepOptions,
  serve,
  step,
  TARGETS,
  type TargetInfo,
  type Timing,
  targetNamed,
  unmount,
} from './harness.js'
import {
  arrowsToGoToChat,
  crumb,
  escapeUntilClosed,
  expectGoToChatHighlighted,
  hasArea,
  OPEN_COMMAND_K,
  openRegion1,
  PAGE_CRUMB,
  propertyRow,
  submenuSearch,
} from './navigate.js'

const WARMUP_LOOPS = 1
/** The time a target, size and throttle may take, warm-up loop aside. */
const BUDGET_MS = 180_000
const CLOSED_MENUS = 100
/** Under this many loops, the spread shown is min–max: a p95 of so few is the max. */
const P95_LOOPS = 20
/** How long to wait, at most, for a busy machine to calm before a target. */
const LOAD_WAIT_MS = 60_000

/** Steps that show a popup: each also has its `(visible)` time. */
const SHOWING = ['open', 'open on page', 'push page', 'submenu'] as const
type Showing = (typeof SHOWING)[number]
const MAIN = [
  'eval',
  'mount 100',
  'open (visible)',
  'open',
  'open on page (visible)',
  'open on page',
  'push page (visible)',
  'push page',
  'pop page',
  'submenu (visible)',
  'submenu',
  'submenu search 1',
  'submenu search 2',
  'submenu search 3',
  'tick',
  'close',
] as const
const SURFACES = ['root', 'depth-2'] as const
type Surface = (typeof SURFACES)[number]
const BREADTHS = ['broad', 'narrow'] as const
type Breadth = (typeof BREADTHS)[number]
type DeepMetric = `${Surface} ${Breadth} ${1 | 2 | 3}`
const DEEP: readonly DeepMetric[] = SURFACES.flatMap((surface) =>
  BREADTHS.flatMap((breadth) =>
    ([1, 2, 3] as const).map(
      (key): DeepMetric => `${surface} ${breadth} ${key}`,
    ),
  ),
)
type Metric = (typeof MAIN)[number] | DeepMetric
const METRICS: readonly Metric[] = [...MAIN, ...DEEP]

/** What each surface's searches type: a broad query, and the narrow "zul". */
const QUERIES = {
  // `ere` matches 81–90% of command-k's rows and 33–41% of filter's values.
  root: { broad: 'ere', narrow: 'zul' },
  // Every unit of Area's: "Unit …".
  'depth-2': { broad: 'uni', narrow: 'zul' },
  // Every leaf of a scaling tree: "Leaf …".
  scaling: { broad: 'lea', narrow: 'zul' },
} as const

function readArg(name: string): string | undefined {
  return process.argv
    .find((value) => value.startsWith(`--${name}=`))
    ?.slice(name.length + 3)
}

function readList(name: string, fallback: string): string[] {
  return (readArg(name) ?? fallback).split(',').filter(Boolean)
}

function readNumbers(name: string, fallback: string): number[] {
  return readList(name, fallback).map((value) => {
    const number = Number(value)
    if (!Number.isInteger(number) || number < 1) {
      throw new Error(`--${name} takes integers of at least 1, got "${value}"`)
    }
    return number
  })
}

const sizes = readList('sizes', SIZES.join(',')).map((size) => {
  if (!isSize(size))
    throw new Error(`--sizes takes ${SIZES.join(', ')}, got "${size}"`)
  return size
})
const throttles = readNumbers('throttle', '1,4')
const [loops = 10] = readNumbers('loops', '10')
const jsonPath = readArg('json')
const named = readArg('targets')
const chosen =
  named === undefined
    ? TARGETS.filter((each) => each.kind !== 'floor')
    : named.split(',').map(targetNamed)
// Each target is shown beside its floor app, measured right after it.
const targets: TargetInfo[] = []
for (const each of chosen) {
  if (!targets.includes(each)) targets.push(each)
  const floor = each.floor === undefined ? undefined : targetNamed(each.floor)
  if (floor && !targets.includes(floor)) targets.push(floor)
}

// ─── Scenarios ───────────────────────────────────────────────────────────────

type Recorder = (metric: Metric, timing: Timing) => void | Promise<void>

async function expectRows(page: Page, shown: boolean, what: string) {
  const count = await page.locator(ROWS).count()
  if (shown ? count === 0 : count > 0) {
    throw new Error(
      `${what}: expected ${shown ? 'rows' : 'no rows'}, found ${count}`,
    )
  }
}

function changed(timing: Timing, what: string): Timing {
  if (timing.mutations === 0)
    throw new Error(`${what} changed nothing on the page`)
  return timing
}

/** A recorded step: changes something, or fails. */
async function measured(
  page: Page,
  record: Recorder,
  metric: Metric,
  act: () => Promise<unknown>,
  options: StepOptions = {},
) {
  await record(
    metric,
    changed(await step(page, act, { what: metric, ...options }), metric),
  )
}

/** A recorded key step (`keyStep`): the key goes up once it has settled. */
async function measuredKey(
  page: Page,
  record: Recorder,
  metric: Metric,
  keys: string,
  options: Omit<StepOptions, 'release'> = {},
) {
  await record(
    metric,
    changed(await keyStep(page, keys, { what: metric, ...options }), metric),
  )
}

/** Types `surface`'s broad query, then its narrow one, a key a step, clearing each after. */
async function deepSearch(
  page: Page,
  record: Recorder,
  surface: Surface,
  queries: { readonly broad: string; readonly narrow: string },
) {
  for (const breadth of BREADTHS) {
    const query = queries[breadth]
    for (const [index, key] of [...query].entries()) {
      const metric =
        `${surface} ${breadth} ${(index + 1) as 1 | 2 | 3}` as const
      await measuredKey(page, record, metric, key)
    }
    await step(
      page,
      async () => {
        for (const _ of query) await page.keyboard.press('Backspace')
      },
      { what: `clearing "${query}"` },
    )
  }
}

/** Hovers a trigger, then clicks it: the click is the open. */
async function clickOpen(
  page: Page,
  record: Recorder,
  selector: string,
  button: 'left' | 'right' = 'left',
) {
  const trigger = page.locator(selector).first()
  await step(page, () => trigger.hover(), {
    start: 'now',
    what: 'the pointer onto the trigger',
  })
  await measured(page, record, 'open', () => trigger.click({ button }), {
    visible: ROWS,
  })
  await expectRows(page, true, 'open')
}

async function escapeClose(page: Page, record: Recorder) {
  await measuredKey(page, record, 'close', 'Escape')
  await expectRows(page, false, 'close')
}

const SCENARIOS: Readonly<
  Record<Scenario, (page: Page, record: Recorder) => Promise<void>>
> = {
  async click(page, record) {
    await clickOpen(page, record, '#root button')
    await escapeClose(page, record)
  },
  async contextmenu(page, record) {
    await clickOpen(page, record, '.area', 'right')
    await escapeClose(page, record)
  },
  async mention(page, record) {
    await page.locator('textarea').first().focus()
    await measuredKey(page, record, 'open', '@', { visible: ROWS })
    await expectRows(page, true, 'open')
    await escapeClose(page, record)
  },
  async combobox(page, record) {
    await clickOpen(page, record, '#root input')
    await escapeClose(page, record)
  },
  async 'command-k'(page, record) {
    await measuredKey(page, record, 'open', OPEN_COMMAND_K, { visible: ROWS })
    await expectRows(page, true, 'open')
    // From the first page: from the second letter, every page.
    await deepSearch(page, record, 'root', QUERIES.root)
    // To Go to chat… (every chat on every device) by the keys, then into it.
    const arrows = await arrowsToGoToChat(page)
    await step(
      page,
      async () => {
        for (const key of arrows) await page.keyboard.press(key)
      },
      { what: 'the keys down to Go to chat…' },
    )
    await expectGoToChatHighlighted(page)
    await measuredKey(page, record, 'push page', 'Enter', {
      visible: PAGE_CRUMB,
    })
    if ((await crumb(page)) !== 'Go to chat')
      throw new Error('Go to chat… did not open')
    await measuredKey(page, record, 'pop page', 'Backspace')
    if ((await crumb(page)) !== null)
      throw new Error('Backspace did not go back')
    await escapeClose(page, record)
    // Straight onto a page of the chat's own: a chat's row menu's Watch….
    const watch = page.locator('[data-bench="open-on"]')
    await step(page, () => watch.hover(), {
      start: 'now',
      what: 'the pointer onto Watch…',
    })
    await measured(page, record, 'open on page', () => watch.click(), {
      visible: PAGE_CRUMB,
    })
    if ((await crumb(page)) !== 'Watch')
      throw new Error('It did not open on Watch…')
    await escapeUntilClosed(page)
  },
  async filter(page, record) {
    await clickOpen(page, record, '#root button')
    // "Filter by…": from the second letter, every property's values.
    await deepSearch(page, record, 'root', QUERIES.root)
    // The pointer onto Repository: its submenu opens at once.
    const search = submenuSearch(page, 'Repository')
    await measured(
      page,
      record,
      'submenu',
      () => propertyRow(page, 'Repository').hover(),
      { start: 'pointer', visible: 'input[placeholder="Repository…"]' },
    )
    if ((await search.count()) === 0) throw new Error('Repository did not open')
    await step(page, () => search.click(), {
      what: "into Repository's search",
    })
    for (const [index, key] of [...'rel'].entries()) {
      const metric = `submenu search ${(index + 1) as 1 | 2 | 3}` as const
      await measuredKey(page, record, metric, key)
    }
    const row = page.locator('[role="menuitemcheckbox"][data-highlighted]')
    const before = await row.getAttribute('aria-checked')
    await measuredKey(page, record, 'tick', 'Enter')
    if ((await row.getAttribute('aria-checked')) === before) {
      throw new Error('Enter did not tick the highlighted value')
    }
    // Area › Region 1, made up at 10x and 100x: its own search, its subtree.
    if (await hasArea(page)) {
      await openRegion1(page)
      await step(page, () => submenuSearch(page, 'Region 1').click(), {
        what: "into Region 1's search",
      })
      await deepSearch(page, record, 'depth-2', QUERIES['depth-2'])
    }
    await escapeClose(page, record)
  },
  async scaling(page, record) {
    await clickOpen(page, record, '#root button')
    await deepSearch(page, record, 'root', QUERIES.scaling)
    await escapeClose(page, record)
  },
}

// ─── Running ─────────────────────────────────────────────────────────────────

function percentile(values: readonly number[], p: number) {
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(
    sorted.length - 1,
    Math.ceil((p / 100) * sorted.length) - 1,
  )
  return sorted[Math.max(0, index)] ?? Number.NaN
}

interface Result {
  readonly target: string
  readonly floorOf: string | null
  /** `null` for a target whose data is one size (`deep-search-scaling`'s). */
  readonly size: Size | null
  readonly throttle: number
  readonly metric: Metric
  readonly samples: number
  readonly median: number
  /** p95 of the samples; with fewer than 20 it's the max, and the table shows min–max. */
  readonly p95: number
  readonly min: number
  readonly max: number
  /** Frames from the input to the paint measured, median. */
  readonly frames: number
  /** Of the step, Ship's app logic (its state and items, and `toNodeDefs`), median. */
  readonly app: number
  /** Of the step, Ship's virtualized list's own work (`VirtualRows`), median. */
  readonly wrapper: number
  /** Rows the search shown matched, median; `null` where no list says. */
  readonly matches: number | null
  /** Every matched row, in order, hashed (`count:fnv`); `null` where no list says. */
  readonly order: string | null
  /** What the slowest sample's time ended on: its last change. */
  readonly last: string
  /** The machine stayed busy (load over half its cores) as this target started. */
  readonly noisy: boolean
}

/** The machine's load, against its cores: a busy machine makes every number noise. */
function machineLoad() {
  const [oneMinute = 0] = loadavg()
  return { load: oneMinute, cores: availableParallelism() }
}
const busy = () => {
  const { load, cores } = machineLoad()
  return load > cores / 2
}
const loadBefore = machineLoad()

// The floors score with a frozen copy of the library's scorer: it must still agree.
{
  const { rows, scores } = checkFrozenScorer(sizes)
  console.error(
    `The floors' frozen scorer agrees with the library's: ${rows} rows, ${scores} scores`,
  )
}

console.error(`Building ${targets.length} production bundles…`)
const bundles = await buildBundles(targets)
const server = serve(bundles)
const browser = await chromium.launch()
const chromiumVersion = browser.version()
const results: Result[] = []
const notes: string[] = []
/** Each target's rows' roles as it opened, to hold its floor to. */
const rolesOf = new Map<string, string>()
let nonce = 0

async function runLoop(
  each: TargetInfo,
  size: Size,
  throttle: number,
  record: Recorder,
) {
  const page = await browser.newPage()
  try {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
    await page.addInitScript(installTracker)
    await page.goto(server.url.href)
    const evalMs = await loadTarget(page, each.name, nonce++)
    record('eval', {
      ms: evalMs,
      visible: null,
      frames: 0,
      mutations: 1,
      last: '',
      app: 0,
      wrapper: 0,
      count: null,
      order: null,
    })
    await prepare(page, size)
    record('mount 100', changed(await mount(page, CLOSED_MENUS), 'mount 100'))
    await unmount(page)
    await mount(page)
    let opened = false
    await SCENARIOS[each.scenario](page, async (metric, timing) => {
      record(metric, timing)
      if (metric === 'open' && !opened) {
        opened = true
        rolesOf.set(
          each.name,
          (await page.evaluate(() => window.__track.roles())) ?? '',
        )
      }
    })
    await checkLateWork(page, `${each.name} ${size} ${throttle}× at its end`)
  } finally {
    await page.close()
  }
}

async function measure(each: TargetInfo, size: Size | null, throttle: number) {
  const label = `${each.name}${size === null ? '' : ` ${size}`} ${throttle}×`
  // A busy machine: wait for it to calm, a while; else say the numbers are noisy.
  const waitedFrom = performance.now()
  while (busy() && performance.now() - waitedFrom < LOAD_WAIT_MS)
    await new Promise((resolve) => setTimeout(resolve, 5_000))
  const noisy = busy()
  if (noisy) {
    const { load, cores } = machineLoad()
    notes.push(
      `${label}: the machine stayed busy (load ${load.toFixed(1)} on ${cores} cores): marked * as noisy`,
    )
  }
  const samples = new Map<Metric, Timing[]>()
  const started = performance.now()
  for (let loop = 0; loop < WARMUP_LOOPS; loop++) {
    await runLoop(each, size ?? '1x', throttle, () => {})
  }
  const warmup = (performance.now() - started) / WARMUP_LOOPS
  const allowed = Math.max(1, Math.min(loops, Math.floor(BUDGET_MS / warmup)))
  if (allowed < loops) {
    notes.push(
      `${label}: capped at ${allowed} of ${loops} loops (a loop took ${(warmup / 1000).toFixed(1)} s)`,
    )
  }
  const add = (metric: Metric, timing: Timing) => {
    const list = samples.get(metric) ?? []
    list.push(timing)
    samples.set(metric, list)
  }
  for (let loop = 0; loop < allowed; loop++) {
    await runLoop(each, size ?? '1x', throttle, (metric, timing) => {
      add(metric, timing)
      if (
        timing.visible !== null &&
        (SHOWING as readonly string[]).includes(metric)
      )
        add(`${metric as Showing} (visible)`, { ...timing, ms: timing.visible })
    })
  }
  for (const metric of METRICS) {
    const list = samples.get(metric)
    if (!list) continue
    const ms = list.map((timing) => timing.ms)
    const counts = list.flatMap((timing) =>
      timing.count === null ? [] : [timing.count],
    )
    const slowest = list.reduce((a, b) => (b.ms > a.ms ? b : a))
    results.push({
      target: each.name,
      floorOf:
        each.kind === 'floor'
          ? (TARGETS.find((other) => other.floor === each.name)?.name ?? null)
          : null,
      size,
      throttle,
      metric,
      samples: ms.length,
      median: percentile(ms, 50),
      p95: percentile(ms, 95),
      min: Math.min(...ms),
      max: Math.max(...ms),
      frames: percentile(
        list.map((timing) => timing.frames),
        50,
      ),
      app: percentile(
        list.map((timing) => timing.app),
        50,
      ),
      wrapper: percentile(
        list.map((timing) => timing.wrapper),
        50,
      ),
      matches: counts.length === 0 ? null : percentile(counts, 50),
      order: list[0]?.order ?? null,
      last: slowest.last,
      noisy,
    })
  }
  console.error(`done: ${label} (${allowed} loops)`)
}

/**
 * Holds a floor to its target: the same rows matched by every search (the
 * run fails otherwise), and the same roles on the rows it opens with.
 */
function compareWithTarget(
  floor: TargetInfo,
  size: Size | null,
  throttle: number,
) {
  const of = targets.find((each) => each.floor === floor.name)
  if (of === undefined) return
  const where = `${of.name}${size === null ? '' : ` ${size}`} ${throttle}×`
  const mine = (target: string) =>
    results.filter(
      (result) =>
        result.target === target &&
        result.size === size &&
        result.throttle === throttle,
    )
  const own = mine(of.name)
  for (const result of mine(floor.name)) {
    const theirs = own.find((other) => other.metric === result.metric)
    if (
      theirs === undefined ||
      theirs.matches === null ||
      result.matches === null
    )
      continue
    if (theirs.matches !== result.matches) {
      throw new Error(
        `${where} "${result.metric}": the target matched ${theirs.matches} rows and its floor ${result.matches}: the floor isn't doing the same work`,
      )
    }
    if (theirs.order !== result.order) {
      throw new Error(
        `${where} "${result.metric}": the floor's rows come in another order than its target's (rows hash ${theirs.order} vs ${result.order}): the floor isn't doing the same work`,
      )
    }
  }
  const roles = rolesOf.get(of.name)
  const floorRoles = rolesOf.get(floor.name)
  if (roles !== undefined && floorRoles !== undefined && roles !== floorRoles) {
    throw new Error(
      `${where}: the target's rows open as "${roles}", its floor's as "${floorRoles}"`,
    )
  }
}

try {
  for (const throttle of throttles) {
    for (const size of sizes) {
      for (const each of targets) {
        if (each.sizeless) continue
        await measure(each, size, throttle)
        if (each.kind === 'floor') compareWithTarget(each, size, throttle)
      }
    }
    for (const each of targets) {
      if (!each.sizeless) continue
      await measure(each, null, throttle)
      if (each.kind === 'floor') compareWithTarget(each, null, throttle)
    }
  }
} finally {
  await browser.close()
  server.stop()
}

// ─── Reporting ───────────────────────────────────────────────────────────────

const find = (
  target: string,
  size: Size | null,
  throttle: number,
  metric: Metric,
) =>
  results.find(
    (result) =>
      result.target === target &&
      result.size === size &&
      result.throttle === throttle &&
      result.metric === metric,
  )

/** p50 (p95), or under 20 loops p50 (min–max); `*` where the machine was busy. */
const cell = (result: Result | undefined) =>
  result === undefined
    ? ''
    : `${result.median.toFixed(1)} (${
        result.samples < P95_LOOPS
          ? `${result.min.toFixed(1)}–${result.max.toFixed(1)}`
          : result.p95.toFixed(1)
      })${result.noisy ? '*' : ''}`

const spread = loops < P95_LOOPS ? 'p50 (min–max)' : 'p50 (p95)'

function printTable(title: string, header: string[], lines: string[][]) {
  if (lines.length === 0) return
  const widths = header.map((text, column) =>
    Math.max(text.length, ...lines.map((line) => (line[column] ?? '').length)),
  )
  const format = (line: string[]) =>
    line.map((text, column) => text.padEnd(widths[column] ?? 0)).join(' │ ')
  console.log(`\n${title}`)
  console.log(format(header))
  console.log(widths.map((width) => '─'.repeat(width)).join('─┼─'))
  for (const line of lines) console.log(format(line))
}

/** Each chosen target's row, its floor's under it. */
function withFloors(
  filter: (each: TargetInfo) => boolean,
  row: (name: string, label: string) => string[] | null,
): string[][] {
  const lines: string[][] = []
  for (const each of targets) {
    if (each.kind === 'floor' || !filter(each)) continue
    const own = row(each.name, each.name)
    if (own === null) continue
    lines.push(own)
    if (
      each.floor !== undefined &&
      targets.some((other) => other.name === each.floor)
    ) {
      const floor = row(each.floor, '  floor')
      if (floor !== null) lines.push(floor)
    }
  }
  return lines
}

const DEEP_LABEL: Readonly<Record<string, Readonly<Record<Surface, string>>>> =
  {
    'command-k': { root: 'first page → every page', 'depth-2': '' },
    filter: {
      root: 'root → every property',
      'depth-2': 'Area › Region 1 → its subtree',
    },
  }

const deepHeader = [
  'target · surface',
  ...BREADTHS.flatMap((breadth) => [1, 2, 3].map((key) => `${breadth} ${key}`)),
  'matches (b1/b2/b3 · n1/n2/n3)',
]

function deepRow(
  name: string,
  label: string,
  surface: Surface,
  size: Size | null,
  throttle: number,
): string[] | null {
  const metrics = DEEP.filter((metric) => metric.startsWith(`${surface} `))
  const found = metrics.map((metric) => find(name, size, throttle, metric))
  if (found.every((result) => result === undefined)) return null
  const matches = (breadth: Breadth) =>
    ([1, 2, 3] as const)
      .map(
        (key) =>
          find(name, size, throttle, `${surface} ${breadth} ${key}`)?.matches ??
          '–',
      )
      .join('/')
  return [
    label,
    ...found.map(cell),
    `${matches('broad')} · ${matches('narrow')}`,
  ]
}

for (const throttle of throttles) {
  for (const size of sizes) {
    const shownMetrics = MAIN.filter((metric) =>
      results.some(
        (result) =>
          result.metric === metric &&
          result.size === size &&
          result.throttle === throttle,
      ),
    )
    printTable(
      `${size} (families: ${{ '1x': 10, '10x': 100, '100x': 1000 }[size]} rows), CPU ${throttle}×: ${spread} ms. "(visible)": input → first paint with the popup placed and visible; the rest: input → paint after the last change (settled)`,
      ['target', ...shownMetrics],
      withFloors(
        (each) => !each.sizeless,
        (name, label) => [
          label,
          ...shownMetrics.map((metric) =>
            cell(find(name, size, throttle, metric)),
          ),
        ],
      ),
    )
    printTable(
      `${size}, CPU ${throttle}×: deep search, each key → paint (settled), ${spread} ms. Broad: "ere" at a root, "uni" in Area › Region 1; narrow: "zul". command-k and filter search inside from the 2nd letter`,
      deepHeader,
      targets
        .filter((each) => each.name in DEEP_LABEL)
        .flatMap((each) =>
          SURFACES.flatMap((surface) => {
            const label = DEEP_LABEL[each.name]?.[surface] ?? ''
            const own = deepRow(
              each.name,
              `${each.name} · ${label}`,
              surface,
              size,
              throttle,
            )
            const floor =
              each.floor === undefined ||
              !targets.some((other) => other.name === each.floor)
                ? null
                : deepRow(each.floor, '  floor', surface, size, throttle)
            return [own, floor].filter(
              (line): line is string[] => line !== null,
            )
          }),
        ),
    )
    // How much of each step was Ship's app logic and its virtualized list.
    const appMetrics = METRICS.filter((metric) =>
      results.some(
        (result) =>
          result.metric === metric &&
          !result.metric.endsWith('(visible)') &&
          result.size === size &&
          result.throttle === throttle &&
          result.app + result.wrapper >= 0.05,
      ),
    )
    printTable(
      `${size}, CPU ${throttle}×: of each step above, p50 ms of Ship's app logic (its state and items, and its wrapper's toNodeDefs) / of Ship's virtualized list (VirtualRows: its rows, offsets and registrations). The rest is the library's (or, on a floor row, the floor's own)`,
      ['target', ...appMetrics],
      withFloors(
        (each) => each.kind === 'fixture',
        (name, label) => [
          label,
          ...appMetrics.map((metric) => {
            const result = find(name, size, throttle, metric)
            return result === undefined
              ? ''
              : `${result.app.toFixed(1)} / ${result.wrapper.toFixed(1)}`
          }),
        ],
      ),
    )
  }
  const scalingMetrics: Metric[] = [
    'open (visible)',
    'open',
    ...DEEP.filter((metric) => metric.startsWith('root')),
    'close',
  ]
  printTable(
    `deep-search-scaling, CPU ${throttle}×: ~50,000 leaves; wide = 1,000 × 50 (depth 1), balanced = 15³ × 15 (depth 3), deep = 2⁸ × 195 (depth 8); deep search from the 1st letter. Broad "lea" (every leaf), narrow "zul" (5 leaves). ${spread} ms; the last column: Ship's virtualized list's p50 ms at broad 1/2/3`,
    [
      'target',
      ...scalingMetrics.map((metric) => metric.replace('root ', '')),
      'matches (b1/b2/b3 · n1/n2/n3)',
      'list (b1/b2/b3)',
    ],
    withFloors(
      (each) => each.sizeless === true,
      (name, label) => {
        const row = deepRow(name, label, 'root', null, throttle)
        return [
          label,
          cell(find(name, null, throttle, 'open (visible)')),
          cell(find(name, null, throttle, 'open')),
          ...(row?.slice(1, 7) ?? []),
          cell(find(name, null, throttle, 'close')),
          row?.[7] ?? '',
          ([1, 2, 3] as const)
            .map(
              (key) =>
                find(
                  name,
                  null,
                  throttle,
                  `root broad ${key}`,
                )?.wrapper.toFixed(1) ?? '–',
            )
            .join('/'),
        ]
      },
    ),
  )
}

const loadAfter = machineLoad()
for (const [when, at] of [
  ['before', loadBefore],
  ['after', loadAfter],
] as const) {
  if (at.load > at.cores / 2) {
    notes.push(
      `the machine was busy ${when} the run (load ${at.load.toFixed(1)} on ${at.cores} cores): its numbers are noisy`,
    )
  }
}
if (notes.length > 0) {
  console.log('\nNotes:')
  for (const note of notes) console.log(`- ${note}`)
}

if (jsonPath !== undefined) {
  await Bun.write(
    jsonPath,
    `${JSON.stringify(
      {
        date: new Date().toISOString(),
        chromium: chromiumVersion,
        loops,
        warmupLoops: WARMUP_LOOPS,
        throttles,
        sizes,
        queries: QUERIES,
        load: { before: loadBefore, after: loadAfter },
        roles: Object.fromEntries(rolesOf),
        notes,
        results,
      },
      null,
      2,
    )}\n`,
  )
  console.error(`wrote ${jsonPath}`)
}
