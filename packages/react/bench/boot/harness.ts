/**
 * What `bench:boot` and `bench:fixtures-snapshot` share: the targets and
 * their production bundles, the page that loads them, and how a step is
 * timed (input event → the paint after the last DOM change it caused).
 */
import type { Page } from 'playwright'
import type {} from '../fixtures/app-time.js'
import type { Size } from '../fixtures/data.js'
import { HEIGHTS } from '../fixtures/menu-text.js'
import type { BootTarget } from './target.js'

export type TargetKind = 'family' | 'fixture' | 'scaling' | 'floor'

/** How the bench drives a target, and so its floor: the same steps. */
export type Scenario =
  | 'click'
  | 'contextmenu'
  | 'mention'
  | 'combobox'
  | 'command-k'
  | 'filter'
  | 'scaling'

export interface TargetInfo {
  readonly name: string
  readonly kind: TargetKind
  readonly scenario: Scenario
  /** The floor app it's shown beside. */
  readonly floor?: string
  readonly entry: string
  /** Its data is one size whatever `--sizes` says: `deep-search-scaling`'s. */
  readonly sizeless?: true
}

const target = (
  name: string,
  kind: TargetKind,
  scenario: Scenario,
  floor?: string,
): TargetInfo => ({
  name,
  kind,
  scenario,
  ...(floor === undefined ? {} : { floor }),
  entry: new URL(
    kind === 'floor' ? `./floors/${name}.tsx` : `./targets/${name}.tsx`,
    import.meta.url,
  ).pathname,
})

const SCALING: readonly TargetInfo[] = (
  ['wide', 'balanced', 'deep'] as const
).flatMap((shape) =>
  (['submenus', 'subpages'] as const).flatMap((nesting) => {
    const name = `scaling-${shape}-${nesting}`
    return [
      {
        ...target(name, 'scaling', 'scaling', `floor-${name}`),
        sizeless: true as const,
      },
      {
        ...target(`floor-${name}`, 'floor', 'scaling'),
        sizeless: true as const,
      },
    ]
  }),
)

export const TARGETS: readonly TargetInfo[] = [
  target('dropdown-menu', 'family', 'click', 'floor-dropdown-menu'),
  target('context-menu', 'family', 'contextmenu', 'floor-context-menu'),
  target('command-menu', 'family', 'click', 'floor-command-menu'),
  target('suggestion-menu', 'family', 'mention', 'floor-suggestion-menu'),
  target('select', 'family', 'click', 'floor-select'),
  target('combobox', 'family', 'combobox', 'floor-combobox'),
  target('command-k', 'fixture', 'command-k', 'floor-command-k'),
  target('filter', 'fixture', 'filter', 'floor-filter'),
  target('floor-dropdown-menu', 'floor', 'click'),
  target('floor-context-menu', 'floor', 'contextmenu'),
  target('floor-command-menu', 'floor', 'click'),
  target('floor-suggestion-menu', 'floor', 'mention'),
  target('floor-select', 'floor', 'click'),
  target('floor-combobox', 'floor', 'combobox'),
  target('floor-command-k', 'floor', 'command-k'),
  target('floor-filter', 'floor', 'filter'),
  ...SCALING,
]

export function targetNamed(name: string): TargetInfo {
  const found = TARGETS.find((each) => each.name === name)
  if (!found) {
    throw new Error(
      `Unknown target "${name}": ${TARGETS.map((each) => each.name).join(', ')}`,
    )
  }
  return found
}

/**
 * Each target as its own production bundle (one ES module, every dependency
 * in it, React's production build), so its evaluation is its own.
 */
export async function buildBundles(
  targets: readonly TargetInfo[],
): Promise<Map<string, string>> {
  const bundles = new Map<string, string>()
  for (const each of targets) {
    const build = await Bun.build({
      entrypoints: [each.entry],
      target: 'browser',
      format: 'esm',
      minify: true,
      define: { 'process.env.NODE_ENV': '"production"' },
    })
    if (!build.success) {
      for (const log of build.logs) console.error(log)
      throw new Error(`Building ${each.name} failed`)
    }
    const [bundle] = build.outputs
    if (!bundle) throw new Error(`Building ${each.name} produced no output`)
    const script = await bundle.text()
    // Production React minifies its errors and drops its dev-only warnings.
    if (
      !script.includes('Minified React error') ||
      script.includes('unique "key" prop')
    ) {
      throw new Error(
        `${each.name}'s bundle does not use the production build of React`,
      )
    }
    bundles.set(each.name, script)
  }
  return bundles
}

/**
 * Rows are held to the heights the fixtures' virtualizer places them at
 * (`menu-text.ts`'s `HEIGHTS`, Ship's estimates); nothing animates, so a
 * close completes in its frame.
 */
const STYLE = `
  body { font: 14px system-ui, sans-serif; margin: 0; }
  button { font: inherit; }
  .area { display: block; width: 240px; height: 60px; border: 1px dashed #aaa; }
  .host { width: 320px; height: 60px; }
  .popup { width: 320px; background: white; border: 1px solid #ddd; }
  .command-popup { position: fixed; top: 64px; left: 0; right: 0; margin: 0 auto; width: 720px; max-width: calc(100% - 48px); background: white; border: 1px solid #ddd; }
  .backdrop { position: fixed; inset: 0; }
  .scroll { max-height: ${HEIGHTS.menu.max}px; overflow: auto; }
  .viewport { max-height: ${HEIGHTS.menu.max}px; overflow-y: auto; }
  .viewport[data-density="command"] { max-height: ${HEIGHTS.command.max}px; }
  .viewport.fit { max-height: min(600px, calc(var(--available-height, 600px) - 48px)); }
  .row { display: flex; gap: 8px; align-items: center; height: ${HEIGHTS.menu.row}px; padding: 0 8px; box-sizing: border-box; white-space: nowrap; overflow: hidden; }
  .row-command { height: ${HEIGHTS.command.row}px; }
  .group-label { display: flex; gap: 6px; align-items: center; height: ${HEIGHTS.menu.label}px; padding: 0 8px; box-sizing: border-box; color: #666; }
  .group-label.command { height: ${HEIGHTS.command.label}px; }
  .separator { height: ${HEIGHTS.menu.separator}px; margin: 0; box-sizing: border-box; border: 0; border-bottom: 1px solid #eee; }
  .empty { height: ${HEIGHTS.menu.row}px; padding: 0 8px; }
  .input { width: 100%; box-sizing: border-box; padding: 8px; }
  .well { display: flex; align-items: center; }
  [data-highlighted] { background: #eee; }
`

export const HTML = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>${STYLE}</style>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`

export function serve(bundles: Map<string, string>) {
  return Bun.serve({
    port: 0,
    fetch(request: Request) {
      const { pathname } = new URL(request.url)
      const name = /^\/bundle\/(.+)\.js$/.exec(pathname)?.[1]
      if (name !== undefined) {
        const script = bundles.get(name)
        if (script === undefined) return new Response('', { status: 404 })
        return new Response(script, {
          headers: { 'content-type': 'text/javascript' },
        })
      }
      return new Response(HTML, { headers: { 'content-type': 'text/html' } })
    },
  })
}

// ─── Timing a step ───────────────────────────────────────────────────────────

/** What starts a step: an input event (a key, a press, a context menu), a pointer move too, or now. */
export type StartOn = 'input' | 'pointer' | 'now'

/** The rows any menu's list holds, by role. */
export const ROWS =
  '[role="option"], [role="menuitem"], [role="menuitemcheckbox"]'

export interface Timing {
  /**
   * Settled: from the input event to the end of the frame that painted the
   * last DOM change it caused, and, for a step that shows a popup, no sooner
   * than the first frame it was visible in.
   */
  readonly ms: number
  /**
   * For a step that shows a popup (`visible`): from the input event to the
   * end of the first frame that painted it placed and visible (a non-empty
   * box, `visibility: visible`, not `display: none`); `null` otherwise.
   */
  readonly visible: number | null
  /** Frames from the input event to the settled one. */
  readonly frames: number
  /** DOM changes it caused. */
  readonly mutations: number
  /** The last of them, and when, from the input event: what the time ends on. */
  readonly last: string
  /**
   * Of the step, the time in the app's own logic (Ship's state and items and
   * its wrapper's `toNodeDefs`, `fixtures/app-time.ts`): 0 for a family menu.
   */
  readonly app: number
  /** Of the step, the time in Ship's virtualized list (`VirtualRows`'s own work). */
  readonly wrapper: number
  /** The rows matching the search shown, where its list says (`data-count`). */
  readonly count: number | null
  /** A hash of every row that list holds, in order (`benchRows`): `null` where none says. */
  readonly order: string | null
}

declare global {
  interface Window {
    __track: {
      arm(start?: StartOn, visible?: string | null): void
      settle(quietMs: number): Promise<Timing>
      releasing(): void
      quiet(
        windowMs: number,
        timerCapMs: number,
      ): Promise<{ late: string[]; unrun: string[] }>
      rows(): string[] | null
      roles(): string | null
    }
  }
}

/**
 * Installed in every page before its scripts. A step is armed, then driven
 * by Playwright's input: the first key press (not a modifier alone), pointer
 * press or context menu event starts it (a pointer move too, for a hover),
 * at the event's own time stamp.
 *
 * Every DOM change after that counts (rows and text, an attribute whose value
 * ends a batch unlike it began, a search box's text), except `style`
 * (positioning writes it on its own schedule), the starting, ending and
 * navigating marks (CSS hooks a frame or a timer holds, by design), live
 * regions (announced on timers of their own) and the records that add a node
 * and take it away again in one batch (it never paints; a change to it while
 * it's attached still counts). Because `style` is ignored, a
 * step that shows a popup also waits for it to be placed and visible: a
 * positioner can hide it with `visibility: hidden` or opacity 0 until it's
 * placed.
 *
 * A frame's end is a task posted from its `requestAnimationFrame` callback:
 * it runs after that frame's style, layout and paint. The step settles once
 * the main thread has been idle and nothing changed for `quietMs` (and its
 * popup is visible); its time is the end of the first frame after its last
 * change. Then `quiet`, with nothing armed, waits for every timer the step
 * scheduled to run (up to `TIMER_CAP_MS`), then for the main thread to be
 * idle and `windowMs` more: any change then is late work, which fails the
 * step, so deferred work can't land in the next step or after the page goes.
 */
export function installTracker() {
  const IGNORED = new Set([
    'style',
    'data-starting-style',
    'data-ending-style',
    // A page change's mark, held for 140 ms by a timer for CSS to key on.
    'data-navigating',
  ])
  const MODIFIERS = new Set(['Control', 'Shift', 'Alt', 'Meta'])
  const ROW_SELECTOR =
    '[role="option"], [role="menuitem"], [role="menuitemcheckbox"]'
  // The tracker's own waits and frames use these, never the wrapped ones.
  const realSetTimeout = window.setTimeout.bind(window)
  const realClearTimeout = window.clearTimeout.bind(window)
  const realIdle = window.requestIdleCallback.bind(window)
  const realCancelIdle = window.cancelIdleCallback.bind(window)
  const realFrame = window.requestAnimationFrame.bind(window)
  const realCancelFrame = window.cancelAnimationFrame.bind(window)
  let armed = false
  /** A settled step's key going up: its timers are still the step's. */
  let releasing = false
  let startOn: StartOn = 'input'
  let start: number | null = null
  let lastChange = -1
  let lastWhat = ''
  let changes = 0
  let frames: number[] = []
  let frameLoop = 0
  let visibleSelector: string | null = null
  let visibleAt: number | null = null
  const late: string[] = []
  /**
   * The timers a step scheduled (`setTimeout`, `requestIdleCallback`,
   * `requestAnimationFrame`), and those their callbacks scheduled in turn,
   * not yet run: `quiet` waits for them before its window, so a deferral
   * of any length (up to `TIMER_CAP_MS`) lands on the step that caused it.
   * A frame chain longer than `FRAME_CHAIN_CAP` frames is a loop, not
   * deferred work: it's no longer waited for.
   */
  const FRAME_CHAIN_CAP = 30
  const pending = new Map<string, string>()
  let running: string | null = null
  /** The last of the step's timers to run since it settled, for a late change's message. */
  let lastRan: string | null = null
  let frameChain = 0
  const tracking = () => armed || releasing || running !== null
  const wrapped = <Id, Args extends unknown[]>(
    kind: string,
    schedule: (run: (...args: Args) => void) => Id,
    describeIt: string,
    callback: (...args: Args) => void,
    chain = 0,
  ): Id => {
    let key = ''
    const id = schedule((...args: Args) => {
      pending.delete(key)
      const outer = running
      const outerChain = frameChain
      running = describeIt
      lastRan = describeIt
      frameChain = chain
      try {
        callback(...args)
      } finally {
        running = outer
        frameChain = outerChain
      }
    })
    key = `${kind}:${String(id)}`
    pending.set(key, describeIt)
    return id
  }
  window.setTimeout = ((
    handler: TimerHandler,
    delay?: number,
    ...args: unknown[]
  ) => {
    if (!tracking() || typeof handler !== 'function')
      return realSetTimeout(handler, delay, ...args)
    return wrapped(
      'timeout',
      (run) => realSetTimeout(run, delay, ...args),
      `a setTimeout of ${delay ?? 0} ms`,
      handler as (...args: unknown[]) => void,
    )
  }) as typeof window.setTimeout
  window.clearTimeout = ((id?: number) => {
    pending.delete(`timeout:${String(id)}`)
    realClearTimeout(id)
  }) as typeof window.clearTimeout
  window.requestIdleCallback = (callback, options) =>
    tracking()
      ? wrapped(
          'idle',
          (run) => realIdle(run, options),
          'a requestIdleCallback',
          callback,
        )
      : realIdle(callback, options)
  window.cancelIdleCallback = (id) => {
    pending.delete(`idle:${String(id)}`)
    realCancelIdle(id)
  }
  window.requestAnimationFrame = (callback) => {
    const chain = running === null ? 0 : frameChain + 1
    return tracking() && chain < FRAME_CHAIN_CAP
      ? wrapped(
          'frame',
          (run) => realFrame(run),
          'a requestAnimationFrame',
          callback,
          chain,
        )
      : realFrame(callback)
  }
  window.cancelAnimationFrame = (id) => {
    pending.delete(`frame:${String(id)}`)
    realCancelFrame(id)
  }
  const describe = (node: Node) =>
    node instanceof Element
      ? `<${node.tagName.toLowerCase()}${node.getAttribute('role') ? ` role="${node.getAttribute('role')}"` : ''}>`
      : node.nodeName
  const noteChange = (what: string, at: number) => {
    if (armed) {
      lastChange = at
      lastWhat = what
      changes++
    } else if (late.length < 20) {
      late.push(
        lastRan === null
          ? what
          : `${what} (after ${lastRan} the step scheduled ran)`,
      )
    }
  }
  const observer = new MutationObserver((records) => {
    const now = performance.now()
    // An attribute counts once a batch, if it ends unlike it began: React
    // sets an input's `name` and takes it away again in one commit.
    const began = new Map<Node, Map<string, string | null>>()
    for (const record of records) {
      if (record.type !== 'attributes') continue
      const name = record.attributeName ?? ''
      const of = began.get(record.target) ?? new Map<string, string | null>()
      if (!of.has(name)) of.set(name, record.oldValue)
      began.set(record.target, of)
    }
    // A node the batch adds to the page and takes away again never paints: a
    // hidden copy of a text field laid out to measure its caret, then
    // dropped. One already on the page as the batch began (its first record
    // removes it) still counts, wherever it goes.
    const present = new Set<Node>()
    const added = new Set<Node>()
    for (const record of records) {
      if (record.type !== 'childList') continue
      for (const node of record.removedNodes)
        if (!added.has(node)) present.add(node)
      for (const node of record.addedNodes)
        if (!present.has(node)) added.add(node)
    }
    const passing = new Set([...added].filter((node) => !node.isConnected))
    for (const record of records) {
      if (
        record.type === 'childList' &&
        [...record.addedNodes, ...record.removedNodes].every((node) =>
          passing.has(node),
        )
      )
        continue
      if (record.type === 'attributes') {
        const name = record.attributeName ?? ''
        if (IGNORED.has(name)) continue
        const of = began.get(record.target)
        if (!of?.has(name)) continue
        const before = of.get(name)
        of.delete(name)
        if (
          record.target instanceof Element &&
          before === record.target.getAttribute(name)
        )
          continue
      }
      const target =
        record.target instanceof Element
          ? record.target
          : record.target.parentElement
      if (target?.closest('[aria-live]')) continue
      noteChange(
        `${record.type}${record.attributeName ? ` ${record.attributeName}` : ''} in ${describe(record.target)}`,
        now,
      )
    }
  })
  const observe = () =>
    observer.observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeOldValue: true,
    })
  if (document.documentElement) observe()
  else document.addEventListener('DOMContentLoaded', observe)
  const onInput = (event: Event) => {
    if (!armed || start !== null) return
    if (event instanceof KeyboardEvent && MODIFIERS.has(event.key)) return
    if (event.type === 'pointermove' && startOn !== 'pointer') return
    start = event.timeStamp
  }
  for (const type of ['keydown', 'pointerdown', 'contextmenu', 'pointermove'])
    window.addEventListener(type, onInput, true)
  // A search box's text is a change too, though no DOM node says it.
  window.addEventListener(
    'input',
    () => noteChange('input', performance.now()),
    true,
  )
  /**
   * Placed and visible: a non-empty box, `visibility: visible`, not
   * `display: none`, and no opacity of 0 on it or any ancestor (a
   * positioner holds its popup at opacity 0 until it's placed).
   */
  const shown = (selector: string) => {
    const element = document.querySelector(selector)
    if (!element) return false
    const box = element.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return false
    const style = getComputedStyle(element)
    if (style.visibility !== 'visible' || style.display === 'none') return false
    for (let at: Element | null = element; at !== null; at = at.parentElement)
      if (Number(getComputedStyle(at).opacity) <= 0) return false
    return true
  }
  const frame = () => {
    frameLoop = realFrame(frame)
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      const end = performance.now()
      frames.push(end)
      if (
        visibleSelector !== null &&
        visibleAt === null &&
        start !== null &&
        shown(visibleSelector)
      )
        visibleAt = end
    }
    channel.port2.postMessage(null)
  }
  const idle = () =>
    new Promise<void>((resolve) =>
      realIdle(() => resolve(), { timeout: 10_000 }),
    )
  const wait = (ms: number) =>
    new Promise<void>((resolve) => realSetTimeout(resolve, ms))
  /** The list of the surface the focus is in. */
  const focusedList = () => {
    for (
      let at: Element | null = document.activeElement;
      at !== null;
      at = at.parentElement
    ) {
      const list = at.querySelector('[data-count]')
      if (list) return list as Element & { benchRows?: () => string[] }
    }
    return null
  }
  /** FNV-1a over the rows, in order. */
  const hash = (rows: readonly string[]) => {
    let h = 0x811c9dc5
    for (const row of rows) {
      for (let at = 0; at < row.length; at++) {
        h ^= row.charCodeAt(at)
        h = Math.imul(h, 0x01000193)
      }
      h ^= 10
      h = Math.imul(h, 0x01000193)
    }
    return `${rows.length}:${(h >>> 0).toString(16)}`
  }
  window.__track = {
    arm(on = 'input', visible = null) {
      armed = true
      pending.clear()
      lastRan = null
      globalThis.__appMs = 0
      globalThis.__wrapperMs = 0
      startOn = on
      start = on === 'now' ? performance.now() : null
      lastChange = -1
      lastWhat = ''
      changes = 0
      frames = []
      visibleSelector = visible
      visibleAt = null
      realCancelFrame(frameLoop)
      frame()
    },
    async settle(quietMs) {
      const began = performance.now()
      for (;;) {
        const seen = changes
        await idle()
        await wait(quietMs)
        if (
          changes === seen &&
          start !== null &&
          (visibleSelector === null || visibleAt !== null)
        )
          break
        if (performance.now() - began > 120_000) {
          armed = false
          realCancelFrame(frameLoop)
          throw new Error(
            start === null
              ? 'The step sent no input the page heard'
              : visibleSelector !== null && visibleAt === null
                ? `Its popup (${visibleSelector}) never showed placed and visible`
                : 'The page never settled: it kept changing for 2 minutes',
          )
        }
      }
      // One frame past the last change: wait for it if it hasn't ended yet.
      const painted = () => frames.find((end) => end > lastChange)
      while (painted() === undefined) await wait(16)
      armed = false
      realCancelFrame(frameLoop)
      const begin = start ?? 0
      const changed = lastChange < 0 ? begin : (painted() ?? begin)
      const end = Math.max(changed, visibleAt ?? 0)
      const list = focusedList()
      const rows = list?.benchRows?.() ?? null
      return {
        ms: Math.max(0, end - begin),
        visible: visibleAt === null ? null : Math.max(0, visibleAt - begin),
        frames: frames.filter((at) => at > begin && at <= end).length,
        mutations: changes,
        last: `${lastWhat} at +${(lastChange - begin).toFixed(1)}ms`,
        app: globalThis.__appMs ?? 0,
        wrapper: globalThis.__wrapperMs ?? 0,
        count: list === null ? null : Number(list.getAttribute('data-count')),
        order: rows === null ? null : hash(rows),
      }
    },
    releasing() {
      releasing = true
    },
    async quiet(windowMs, timerCapMs) {
      armed = false
      releasing = false
      lastRan = null
      // The step's timers first, however late they're due (up to the cap).
      const until = performance.now() + timerCapMs
      while (pending.size > 0 && performance.now() < until) await wait(10)
      const unrun = [...new Set(pending.values())]
      pending.clear()
      await idle()
      await wait(windowMs)
      await idle()
      return { late: late.splice(0), unrun }
    },
    rows() {
      return focusedList()?.benchRows?.() ?? null
    },
    roles() {
      // The first row's role, after its ancestors' that say something.
      const row = document.querySelector(ROW_SELECTOR)
      if (!row) return null
      const chain: string[] = []
      for (let at: Element | null = row; at !== null; at = at.parentElement) {
        const role = at.getAttribute('role')
        if (
          role &&
          role !== 'presentation' &&
          role !== 'none' &&
          role !== 'group'
        )
          chain.unshift(role)
      }
      return chain.join(' › ')
    },
  }
}

/** How long nothing may change before a step counts as settled. */
export const QUIET_MS = 150
/**
 * After a step settles, how long more (after the main thread is idle) nothing
 * may change with no step armed: deferred work later than its last change,
 * 150 ms of quiet, an idle period and this, fails the run.
 */
export const LATE_MS = 600
/**
 * The longest `quiet` waits for the timers a step scheduled (and theirs) to
 * run before its window. A timer still to run then is reported, not failed.
 */
export const TIMER_CAP_MS = 3000

/** Fails if the page changes, with nothing armed, once it's idle and `LATE_MS` more. */
export async function checkLateWork(page: Page, what: string) {
  const { late, unrun } = await page.evaluate(
    ({ window_, cap }) => window.__track.quiet(window_, cap),
    { window_: LATE_MS, cap: TIMER_CAP_MS },
  )
  if (late.length > 0) {
    throw new Error(
      `${what}: the page changed after the step had settled, so its time missed deferred work (or would bill it to the next step). First change: ${late[0]}`,
    )
  }
  if (unrun.length > 0 && !warnedUnrun.has(what)) {
    warnedUnrun.add(what)
    console.error(
      `note: ${what}: ${unrun.join(', ')} still to run ${TIMER_CAP_MS} ms after it settled; not waited for`,
    )
  }
}
const warnedUnrun = new Set<string>()

export interface StepOptions {
  readonly start?: StartOn
  /** A selector for the popup the step shows: it ends no sooner than that is visible. */
  readonly visible?: string
  /** What the step does, for a late-work failure's message. */
  readonly what?: string
  /**
   * Runs once the step has settled, before its quiet window: a key held down
   * through the step goes up here. The timers it schedules are the step's,
   * waited for as the step's own, and a change it makes fails as late work.
   */
  readonly release?: () => Promise<unknown>
}

/**
 * Runs `act` as one step: from its first input to the paint after its last
 * change (and its popup visible), then a quiet window with nothing armed
 * that fails on any change. Every action of a scenario is a step, recorded
 * or not.
 */
export async function step(
  page: Page,
  act: () => Promise<unknown>,
  { start = 'input', visible, what = 'a step', release }: StepOptions = {},
): Promise<Timing> {
  await page.evaluate(({ on, visible }) => window.__track.arm(on, visible), {
    on: start,
    visible: visible ?? null,
  })
  await act()
  const timing = await page.evaluate(
    (quiet) => window.__track.settle(quiet),
    QUIET_MS,
  )
  if (release) {
    await page.evaluate(() => window.__track.releasing())
    await release()
  }
  await checkLateWork(page, what)
  return timing
}

/**
 * A key, or a chord (`ControlOrMeta+k`), pressed as one step and let go only
 * once the step has settled, as a person's key-up comes tens of ms later.
 * Playwright's `press` and `type` send the key-up right behind the key-down:
 * handled just after a frame has started, a key-up makes Chromium hold the
 * frame probe's task (and the page's timers) to the frame after, which adds
 * a frame to the step that it never cost on screen (UI-869).
 */
export async function keyStep(
  page: Page,
  keys: string,
  options: Omit<StepOptions, 'release'> = {},
): Promise<Timing> {
  // Playwright's chord rule: `+` joins keys only after a key, so `+` is a key.
  const parts = keys.split(/(?<=[^+])\+(?=.)/)
  return step(
    page,
    async () => {
      for (const key of parts) await page.keyboard.down(key)
    },
    {
      ...options,
      release: async () => {
        for (const key of [...parts].reverse()) await page.keyboard.up(key)
      },
    },
  )
}

/** Loads a target's bundle into the page: returns its evaluation time, in ms. */
export async function loadTarget(
  page: Page,
  name: string,
  nonce: number,
): Promise<number> {
  return page.evaluate(
    async ({ name, nonce }) => {
      const text = await (await fetch(`/bundle/${name}.js`)).text()
      // A source of its own each time, so no compilation cache serves it.
      const url = URL.createObjectURL(
        new Blob([`${text}\n//# bench-load-${nonce}`], {
          type: 'text/javascript',
        }),
      )
      const start = performance.now()
      await import(/* @vite-ignore */ url)
      const ms = performance.now() - start
      URL.revokeObjectURL(url)
      if (!window.__bootTarget) throw new Error(`${name} defined no target`)
      return ms
    },
    { name, nonce },
  )
}

export async function prepare(page: Page, size: Size) {
  await page.evaluate((size) => window.__bootTarget?.prepare(size), size)
}

/**
 * Mounts closed menus (`count`) or the menu the bench drives (none), from
 * the moment it's asked to the paint after its commit, then a quiet window.
 */
export async function mount(page: Page, count?: number): Promise<Timing> {
  await page.evaluate(async (count) => {
    const root = document.getElementById('root')
    if (!root || !window.__bootTarget) throw new Error('No target')
    window.__track.arm('now')
    if (count === undefined) await window.__bootTarget.mount(root)
    else await window.__bootTarget.mountClosed(root, count)
  }, count)
  const timing = await page.evaluate(
    (quiet) => window.__track.settle(quiet),
    QUIET_MS,
  )
  await checkLateWork(page, count === undefined ? 'mount' : `mount ${count}`)
  return timing
}

export async function unmount(page: Page) {
  await step(page, () => page.evaluate(() => window.__bootTarget?.unmount()), {
    start: 'now',
    what: 'unmount',
  })
}

export async function info(
  page: Page,
): Promise<ReturnType<BootTarget['info']>> {
  return page.evaluate(() => window.__bootTarget?.info() ?? {})
}
