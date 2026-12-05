/**
 * The fixtures' behaviour-equivalence gate. Drives a fixed sequence of steps
 * on each fixture (`command-k`, `filter`) at 1x and 10x in Chromium, from the
 * same production bundles `bench:boot` measures, and records after each step
 * the DOM (elements, attributes but `style`, text but a live region's), the
 * accessibility tree, and every row the focused list holds in order (from
 * its virtualizer, not the DOM: how many, a hash of them all, the first and
 * last 25), so the order of results past the first screen is checked too.
 * Generated ids are numbered in order of appearance, so their values may
 * change but what refers to what may not. Steps are compared by their place:
 * the same steps, in the same order, each the same.
 *
 *   bun run bench:fixtures-snapshot            # compare with snapshots/, exit 1 on a difference
 *   bun run bench:fixtures-snapshot -- --write # record snapshots/ again
 *
 * A later change to the library keeps these identical, or says why not.
 */
import { mkdir } from 'node:fs/promises'
import { chromium, type Locator, type Page } from 'playwright'
import {
  buildBundles,
  checkLateWork,
  installTracker,
  loadTarget,
  mount,
  prepare,
  ROWS,
  type StepOptions,
  serve,
  step,
  targetNamed,
} from '../boot/harness.js'
import {
  arrowsToGoToChat,
  crumb,
  escapeUntilClosed,
  expectGoToChatHighlighted,
  hasArea,
  OPEN_COMMAND_K,
  openRegion1,
  propertyRow,
  submenuSearch,
} from '../boot/navigate.js'
import type { Size } from './data.js'

const SNAPSHOTS = new URL('./snapshots/', import.meta.url).pathname
const SIZES: readonly Size[] = ['1x', '10x']
const write = process.argv.includes('--write')

/**
 * The page's DOM as lines: each element with its sorted attributes (not
 * `style`: positions and measured sizes), each text node trimmed. Every `id`
 * and every React id is renamed by its order of first appearance, in ids and
 * in the attributes that refer to them.
 */
function serializeDom(): string[] {
  const ids = new Map<string, string>()
  const name = (value: string) => {
    let renamed = ids.get(value)
    if (renamed === undefined) {
      renamed = `id${ids.size + 1}`
      ids.set(value, renamed)
    }
    return renamed
  }
  for (const element of document.querySelectorAll('[id]')) name(element.id)
  const REACT_ID = /_r_[0-9a-z]+_|«r[0-9a-z]+»|:r[0-9a-z]+:/g
  const value = (text: string) =>
    text
      .split(/(\s+)/)
      .map((token) => (ids.has(token) ? (ids.get(token) ?? token) : token))
      .join('')
      .replace(REACT_ID, (id) => name(id))
  const lines: string[] = []
  const walk = (node: Node, depth: number) => {
    const indent = '  '.repeat(depth)
    if (node.nodeType === Node.TEXT_NODE) {
      // A live region's words change on timers of their own.
      if (node.parentElement?.closest('[aria-live], [role="status"]')) return
      const text = node.textContent?.trim()
      if (text) lines.push(`${indent}"${text}"`)
      return
    }
    if (!(node instanceof Element)) return
    const tag = node.tagName.toLowerCase()
    if (tag === 'script' || tag === 'style') return
    const attributes = [...node.attributes]
      .filter((attribute) => attribute.name !== 'style')
      .map((attribute) => `${attribute.name}="${value(attribute.value)}"`)
      .sort()
    // An input's text is its value, not an attribute.
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)
      attributes.push(`(value)="${node.value}"`)
    lines.push(
      `${indent}<${tag}${attributes.length ? ` ${attributes.join(' ')}` : ''}>`,
    )
    for (const child of node.childNodes) walk(child, depth + 1)
  }
  walk(document.body, 0)
  const focused = document.activeElement
  lines.push(
    `(focus) ${focused === null || focused === document.body ? 'body' : `<${focused.tagName.toLowerCase()}${focused.id ? ` id="${value(focused.id)}"` : ''}>`}`,
  )
  return lines
}

interface Recorded {
  readonly step: string
  readonly lines: readonly string[]
}

/** How many of a list's rows to show at each end: the rest are in its hash. */
const ROW_ENDS = 25

/** FNV-1a over the rows, in order. */
function hashRows(rows: readonly string[]) {
  let h = 0x811c9dc5
  for (const row of rows) {
    for (let at = 0; at < row.length; at++) {
      h ^= row.charCodeAt(at)
      h = Math.imul(h, 0x01000193)
    }
    h ^= 10
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

async function record(page: Page, name: string, into: Recorded[]) {
  if (into.some((each) => each.step === name))
    throw new Error(`Two steps are named "${name}": name each step once`)
  const dom = await page.evaluate(serializeDom)
  // A status's words change on timers of their own: its role is kept.
  const aria = (await page.locator('body').ariaSnapshot())
    .split('\n')
    .map((line) => line.replace(/^(\s*- status)\b.*$/, '$1'))
  const rows = await page.evaluate(() => window.__track.rows())
  const list =
    rows === null
      ? ['(no list has focus)']
      : [
          `${rows.length} rows, hash ${hashRows(rows)}`,
          ...rows.slice(0, ROW_ENDS),
          ...(rows.length > 2 * ROW_ENDS
            ? ['…', ...rows.slice(-ROW_ENDS)]
            : rows.slice(ROW_ENDS)),
        ]
  into.push({
    step: name,
    lines: [
      `## ${into.length + 1}. ${name}`,
      '### dom',
      ...dom,
      '### aria',
      ...aria,
      '### rows',
      ...list,
      '',
    ],
  })
}

type Act = (
  name: string,
  action: () => Promise<unknown>,
  options?: StepOptions,
) => Promise<void>

type Sequence = (page: Page, act: Act) => Promise<void>

const keys =
  (page: Page, ...pressed: string[]) =>
  async () => {
    for (const key of pressed) await page.keyboard.press(key)
  }

/**
 * Escape until no menu row shows (a submenu's Escape may close only it),
 * each its own step; throws if the menu stays open.
 */
const closeAll = (page: Page) => () => escapeUntilClosed(page)

async function expectClosed(page: Page, what: string) {
  const left = await page.locator(ROWS).count()
  if (left > 0) throw new Error(`${what}: the menu stayed open (${left} rows)`)
}

/**
 * Clicks, then takes the pointer off every menu: left over a row, it would
 * hover whatever row the next step moves under it, at a time no step sets.
 */
async function clickThenAway(page: Page, target: Locator) {
  await target.click()
  await page.mouse.move(1250, 710)
}

/** The open submenu holding `placeholder`'s search box. */
const submenuOf = (page: Page, name: string) =>
  page.locator(`[role="dialog"]:has(input[placeholder="${name}…"])`)

const SEQUENCES: Readonly<Record<'command-k' | 'filter', Sequence>> = {
  async 'command-k'(page, act) {
    await act('open with ⌘K', keys(page, OPEN_COMMAND_K))
    await act('type "r"', () => page.keyboard.type('r'))
    await act('type "e": deep search', () => page.keyboard.type('e'))
    await act(
      'arrow down through the deep results',
      keys(page, 'ArrowDown', 'ArrowDown'),
    )
    await act('End: the last deep result', keys(page, 'End'))
    await act('clear the search', keys(page, 'Backspace', 'Backspace'))
    await act('type "zul": a narrow deep search', () =>
      page.keyboard.type('zul'),
    )
    await act('arrow down to the second match', keys(page, 'ArrowDown'))
    await act('choose it with Enter', keys(page, 'Enter'))
    await expectClosed(page, 'choosing a deep result')
    await act('open again with ⌘K', keys(page, OPEN_COMMAND_K))
    await act(
      'arrow down to Go to chat…',
      keys(page, ...(await arrowsToGoToChat(page))),
    )
    await expectGoToChatHighlighted(page)
    await act('open Go to chat…', keys(page, 'Enter'))
    if ((await crumb(page)) !== 'Go to chat')
      throw new Error('Go to chat… did not open')
    await act('type "fix" in it', () => page.keyboard.type('fix'))
    await act(
      'arrow down twice in Go to chat…',
      keys(page, 'ArrowDown', 'ArrowDown'),
    )
    await act(
      "clear Go to chat…'s search",
      keys(page, 'Backspace', 'Backspace', 'Backspace'),
    )
    await act('go back', keys(page, 'Backspace'))
    await act('type "#": Go to pull request…', () => page.keyboard.type('#'))
    await act('go back again', keys(page, 'Backspace'))
    await act('close', closeAll(page), { start: 'now' })
    await act('open on Watch…', () =>
      page.locator('[data-bench="open-on"]').click(),
    )
    await act('open Pull requests…', keys(page, 'Enter'))
    await act('back to Watch…', keys(page, 'Backspace'))
    await act('back to the chat', keys(page, 'Backspace'))
    await act('close from the chat', closeAll(page), { start: 'now' })
  },
  async filter(page, act) {
    const trigger = page.locator('#root button').first()
    await act('open', () => trigger.click())
    await act('search "re": into every property', () =>
      page.keyboard.type('re'),
    )
    await act(
      "arrow down through the root's deep results",
      keys(page, 'ArrowDown', 'ArrowDown'),
    )
    await act("End: the root's last deep result", keys(page, 'End'))
    await act('tick that deep result with Enter', keys(page, 'Enter'))
    await act('click a deep result at the root', () =>
      clickThenAway(page, page.locator('[role="menuitemcheckbox"]').first()),
    )
    await act("clear the root's search", keys(page, 'Backspace', 'Backspace'))
    await act('search "zul": a narrow deep search', () =>
      page.keyboard.type('zul'),
    )
    await act('arrow down to the second match', keys(page, 'ArrowDown'))
    await act(
      'clear the narrow search',
      keys(page, 'Backspace', 'Backspace', 'Backspace'),
    )
    await act(
      'the pointer onto Repository',
      () => propertyRow(page, 'Repository').hover(),
      { start: 'pointer' },
    )
    await act("into Repository's search", () =>
      submenuSearch(page, 'Repository').click(),
    )
    await act('type "rel" in Repository', () => page.keyboard.type('rel'))
    await act('tick the first with Enter', keys(page, 'Enter'))
    await act(
      "clear Repository's search",
      keys(page, 'Backspace', 'Backspace', 'Backspace'),
    )
    await act('click a value in Repository', () =>
      clickThenAway(
        page,
        submenuOf(page, 'Repository')
          .locator('[role="menuitemcheckbox"]')
          .nth(2),
      ),
    )
    await act("to Repository's last row", keys(page, 'End'))
    await act('unfold the values with none', keys(page, 'Enter'))
    await act('close', closeAll(page), { start: 'now' })
    await act('open again', () => trigger.click())
    await act(
      'the pointer onto Model',
      () => propertyRow(page, 'Model').hover(),
      { start: 'pointer' },
    )
    // Area, made up at 10x: values 6 submenus deep, each searching its subtree.
    if (await hasArea(page)) {
      await act('the pointer onto Area › Region 1', () => openRegion1(page), {
        start: 'now',
      })
      await act("into Region 1's search", () =>
        submenuSearch(page, 'Region 1').click(),
      )
      await act('type "un": a deep search of its subtree', () =>
        page.keyboard.type('un'),
      )
      await act(
        "arrow down through Region 1's deep results",
        keys(page, 'ArrowDown', 'ArrowDown'),
      )
      await act("End: Region 1's last deep result", keys(page, 'End'))
      await act(
        'tick a deep result in Region 1 with Enter',
        keys(page, 'Enter'),
      )
    }
    await act('close again', closeAll(page), { start: 'now' })
  },
}

const fixtures = ['command-k', 'filter'] as const
const bundles = await buildBundles(fixtures.map(targetNamed))
const server = serve(bundles)
const browser = await chromium.launch()
let failed = false

/** The recorded steps, in their order: `## n. name` then its lines. */
const stepsOf = (lines: readonly string[]) => {
  const steps: { name: string; lines: string[] }[] = []
  for (const line of lines) {
    if (line.startsWith('## ')) steps.push({ name: line, lines: [] })
    steps.at(-1)?.lines.push(line)
  }
  return steps
}

try {
  for (const fixture of fixtures) {
    for (const size of SIZES) {
      const page = await browser.newPage()
      const recorded: Recorded[] = []
      try {
        await page.addInitScript(installTracker)
        await page.goto(server.url.href)
        await loadTarget(page, fixture, 0)
        await prepare(page, size)
        await mount(page)
        await record(page, 'mounted', recorded)
        await SEQUENCES[fixture](page, async (name, action, options) => {
          // A step that runs steps of its own (`openRegion1`) is its own timer.
          if (options?.start === 'now') await action()
          else await step(page, action, { what: name, ...options })
          await record(page, name, recorded)
        })
        await checkLateWork(page, `${fixture} ${size} at its end`)
      } finally {
        await page.close()
      }
      const text = `${recorded.flatMap((each) => each.lines).join('\n')}\n`
      const file = `${SNAPSHOTS}${fixture}-${size}.txt`
      if (write) {
        await mkdir(SNAPSHOTS, { recursive: true })
        await Bun.write(file, text)
        console.log(`wrote ${file} (${recorded.length} steps)`)
        continue
      }
      const baseline = Bun.file(file)
      if (!(await baseline.exists())) {
        console.error(`${fixture} ${size}: no snapshot; run with --write first`)
        failed = true
        continue
      }
      const want = stepsOf((await baseline.text()).split('\n'))
      const got = stepsOf(text.split('\n'))
      const diffs: string[] = []
      if (want.length !== got.length)
        diffs.push(`  ${got.length} steps now, ${want.length} in the snapshot`)
      for (let at = 0; at < Math.max(want.length, got.length); at++) {
        const before = want[at]
        const after = got[at]
        if (before?.name !== after?.name) {
          diffs.push(
            `  step ${at + 1}: "${after?.name ?? '(none)'}" now, "${before?.name ?? '(none)'}" in the snapshot`,
          )
          if (diffs.length >= 5) break
          continue
        }
        const a = before?.lines ?? []
        const b = after?.lines ?? []
        let line = 0
        while (line < Math.max(a.length, b.length) && a[line] === b[line])
          line++
        if (line === Math.max(a.length, b.length)) continue
        const around = (lines: readonly string[]) =>
          lines
            .slice(Math.max(0, line - 1), line + 3)
            .map((each) => `      ${each}`)
        diffs.push(
          [
            `  ${after?.name}, its line ${line + 1}:`,
            '    snapshot:',
            ...around(a),
            '    now:',
            ...around(b),
          ].join('\n'),
        )
        if (diffs.length >= 5) break
      }
      if (diffs.length === 0) {
        console.log(`${fixture} ${size}: matches (${recorded.length} steps)`)
      } else {
        failed = true
        console.error(
          `${fixture} ${size}: differs from its snapshot. First differences:`,
        )
        for (const diff of diffs) console.error(diff)
      }
    }
  }
} finally {
  await browser.close()
  server.stop()
}
if (failed) process.exit(1)
