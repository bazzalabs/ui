import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pageName } from '../lib/page-format'
import { referenceAnchors } from '../lib/reference-data'
import { apiOf } from './api'
import { checkCoverage } from './coverage'
import { notTaught } from './not-taught'
import { compile } from './project'
import { readReference, referenceFile, referenceSource } from './reference'
import { prepareSamples } from './samples'
import { checkSite, hasExample } from './site'

// `bun run docs:check` checks every page, `bun run docs:check menus/submenus` only
// those named. With `--shrink` it first takes what's done off `not-taught.ts`.
const site = resolve(import.meta.dirname, '..')
const content = join(site, 'content/docs')
const args = process.argv.slice(2)
const shrink = args.includes('--shrink')
const chosen = args.filter((arg) => arg !== '--shrink')

const pages = new Map(
  globSync('**/*.mdx', { cwd: content }).map((path) => [
    pageName(path),
    readFileSync(join(content, path), 'utf8'),
  ]),
)
for (const page of chosen)
  if (!pages.has(page)) {
    console.error(`There's no page content/docs/${page}.mdx`)
    process.exit(1)
  }

const { checked, problems: siteProblems } = checkSite(pages, {
  reference: referenceAnchors,
  hasExample,
})
const samples = prepareSamples(
  new Map([...checked].map(([page, { blocks }]) => [page, blocks])),
)
const { api, sampleProblems } = compile(
  new Map([...samples.files, [referenceFile, referenceSource]]),
  (project) => ({
    api: apiOf(readReference(project)),
    sampleProblems: samples.read(project),
  }),
)
const coverage = checkCoverage(checked, api, notTaught)

/** Names in `not-taught.ts` that are explained by now, or gone. */
function staleNames() {
  const path = join(import.meta.dirname, 'not-taught.ts')
  const lines = readFileSync(path, 'utf8').split('\n')
  const isStale = (line: string) =>
    coverage.stale.some((name) => line.trim() === `'${name}',`)
  if (shrink) {
    writeFileSync(path, lines.filter((line) => !isStale(line)).join('\n'))
    return []
  }
  return lines.flatMap((line, index) =>
    isStale(line)
      ? [
          {
            page: undefined,
            file: 'check/not-taught.ts',
            line: index + 1,
            rule: 'shrink',
            message: `${line.trim().slice(1, -2)} is done or gone. Run \`bun run docs:check --shrink\` to take it off the list`,
          },
        ]
      : [],
  )
}

const problems = [
  ...[...siteProblems, ...sampleProblems, ...coverage.problems].map(
    ({ page, ...problem }) => ({
      page,
      file: `content/docs/${page}.mdx`,
      ...problem,
    }),
  ),
  ...coverage.missing.map((name) => ({
    page: undefined,
    file: 'check/not-taught.ts',
    line: 1,
    rule: 'coverage',
    message: `No page explains ${name}. Explain it and name it in the page's covers, or give a reason not to in check/not-taught.ts`,
  })),
  ...staleNames(),
].filter(({ page }) => chosen.length === 0 || (page && chosen.includes(page)))

for (const { file, line, rule, message } of problems)
  console.error(`apps/site/${file}:${line}  ${rule}  ${message}`)
if (problems.length > 0) {
  console.error(
    `\n${problems.length} to fix. The rules are in apps/site/content/STYLE.md.`,
  )
  process.exitCode = 1
} else console.log(`Checked ${chosen.length || pages.size} pages.`)
