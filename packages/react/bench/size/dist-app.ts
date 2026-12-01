/**
 * What an app ships of each menu family, bundled from the built `dist`
 * (UI-751), checked against `app-budgets.json`.
 *
 *   bun run build && bun run bench:dist-app
 *
 * `bench:size` bundles each entry whole from `src`: every export kept. An
 * app keeps only what it reaches, through `dist`: each app in `apps/`
 * imports one family from its published path (`@bazza-ui/react/select`,
 * resolved through `package.json` `exports`, as an app resolves it) and
 * renders a typical menu (its root, trigger, portal, positioner, popup,
 * surface, list and an item). Rolldown, Vite's bundler, bundles it,
 * minified ESM with React external and every other dependency bundled, then
 * gzips it. A family whose unused parts an app no longer drops (a namespace
 * rendered as an object, a shared chunk) shows here, not in `bench:size`.
 *
 * Exits non-zero when an app's gzip size is over its budget, unless
 * `BENCH_SIZE_REPORT_ONLY=1` is set, as `bench:size`. `BENCH_DIST_ROOT`
 * measures another build of the package (a directory with its
 * `package.json` and `dist`). Raising a budget: "Bundle size" in
 * packages/react/AGENTS.md.
 */
import { appendFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const APPS = new URL('./apps/', import.meta.url).pathname
const BUDGETS = new URL('./app-budgets.json', import.meta.url).pathname
const PACKAGE =
  process.env.BENCH_DIST_ROOT ?? new URL('../../', import.meta.url).pathname
const FAMILIES = [
  'dropdown-menu',
  'context-menu',
  'command-menu',
  'suggestion-menu',
  'select',
  'combobox',
] as const

/** What this bench uses of rolldown's API. */
interface Rolldown {
  rolldown(options: Record<string, unknown>): Promise<{
    generate(options: Record<string, unknown>): Promise<{
      output: Array<{ type: 'chunk' | 'asset'; code?: string }>
    }>
    close(): Promise<void>
  }>
}

/** Rolldown, the bundler tsdown builds `dist` with (its own dependency). */
async function loadRolldown(): Promise<Rolldown> {
  const require = createRequire(import.meta.url)
  const path = createRequire(require.resolve('tsdown')).resolve('rolldown')
  return (await import(pathToFileURL(path).href)) as Rolldown
}

const pkg = await Bun.file(join(PACKAGE, 'package.json')).json()
/** Each family's published path, as an app resolves it (`exports`). */
const alias = Object.fromEntries(
  FAMILIES.map((family) => {
    const target = (
      pkg.exports as Record<string, { import: string } | undefined>
    )[`./${family}`]?.import
    if (!target) throw new Error(`package.json exports no ./${family}`)
    return [`@bazza-ui/react/${family}`, join(PACKAGE, target)]
  }),
)

const budgets: Record<string, number> = await Bun.file(BUDGETS).json()
const { rolldown } = await loadRolldown()

interface Row {
  app: string
  minified: number
  gzip: number
  budget: number | undefined
}

async function measure(app: string): Promise<Row> {
  const bundle = await rolldown({
    input: `${APPS}${app}.tsx`,
    external: [/^react($|\/)/, /^react-dom($|\/)/],
    resolve: { alias },
    transform: {
      define: { 'process.env.NODE_ENV': '"production"' },
      jsx: { runtime: 'automatic' },
    },
    platform: 'browser',
    logLevel: 'silent',
  })
  const { output } = await bundle.generate({ format: 'esm', minify: true })
  await bundle.close()
  const code = output
    .filter((chunk) => chunk.type === 'chunk')
    .map((chunk) => chunk.code ?? '')
    .join('\n')
  const bytes = new TextEncoder().encode(code)
  return {
    app,
    minified: bytes.byteLength,
    gzip: Bun.gzipSync(bytes, { level: 9 }).byteLength,
    budget: budgets[app],
  }
}

const rows: Row[] = []
for (const app of FAMILIES) rows.push(await measure(app))

const kb = (bytes: number) => `${(bytes / 1000).toFixed(2)} kB`
const delta = (row: Row) => {
  if (row.budget === undefined) return 'no budget'
  const diff = row.gzip - row.budget
  const percent = ((diff / row.budget) * 100).toFixed(1)
  return `${diff > 0 ? '+' : ''}${diff} B (${diff > 0 ? '+' : ''}${percent}%)`
}
const over = rows.filter(
  (row) => row.budget === undefined || row.gzip > row.budget,
)

console.log(
  `An app of each family, from ${join(PACKAGE, 'dist')}: rolldown, minified ESM, React external, gzip -9:`,
)
console.table(
  rows.map((row) => ({
    app: row.app,
    minified: kb(row.minified),
    gzip: kb(row.gzip),
    'gzip (B)': row.gzip,
    'budget (B)': row.budget ?? '-',
    delta: delta(row),
  })),
)

const summaryPath = process.env.GITHUB_STEP_SUMMARY
if (summaryPath) {
  const lines = [
    '## Menu family app size, from dist',
    '',
    'An app rendering one family, bundled from `dist` with rolldown: minified ESM, React external, gzip -9. Delta is gzip minus budget.',
    '',
    '| App | Minified | Gzip | Budget | Delta |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...rows.map(
      (row) =>
        `| ${over.includes(row) ? '❌' : '✅'} \`${row.app}\` | ${kb(row.minified)} | ${kb(row.gzip)} (${row.gzip} B) | ${row.budget === undefined ? '-' : `${kb(row.budget)} (${row.budget} B)`} | ${delta(row)} |`,
    ),
    '',
  ]
  await appendFile(summaryPath, `${lines.join('\n')}\n`)
}

if (over.length > 0) {
  console.error(
    `\nOver budget: ${over
      .map((row) =>
        row.budget === undefined
          ? `${row.app} has no budget in bench/size/app-budgets.json`
          : `${row.app} gzips to ${row.gzip} B, ${row.gzip - row.budget} B over its ${row.budget} B budget`,
      )
      .join('; ')}.\n` +
      'Shrink it, or raise its budget deliberately: see "Bundle size" in packages/react/AGENTS.md.',
  )
  if (process.env.BENCH_SIZE_REPORT_ONLY === '1') {
    console.error('BENCH_SIZE_REPORT_ONLY is set: reporting only, not failing.')
  } else {
    process.exit(1)
  }
}
