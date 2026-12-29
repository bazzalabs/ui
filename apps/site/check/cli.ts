import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { isNew, pageName } from '../lib/page-format'
import { referenceAnchors } from '../lib/reference-data'
import { apiOf } from './api'
import { comingPages } from './coming-pages'
import { checkCoverage } from './coverage'
import { notTaught } from './not-taught'
import { oldPages } from './old-pages'
import { compile } from './project'
import { readReference, referenceFile, referenceSource } from './reference'
import { prepareSamples } from './samples'
import { checkSite, hasExample } from './site'
import { uncovered } from './uncovered'

// `bun run docs:check` checks every page, `bun run docs:check menus/search` only
// those named. With `--shrink` it first takes what's done off the lists.
const site = resolve(import.meta.dirname, '..')
const content = join(site, 'content/docs')
const args = process.argv.slice(2)
const shrink = args.includes('--shrink')
const chosen = args.filter((arg) => arg !== '--shrink')

const written = globSync('**/*.mdx', { cwd: content }).map((path) => ({
  name: pageName(path),
  path: `content/docs/${path}`,
  source: readFileSync(join(content, path), 'utf8'),
}))
const isOnTree = (page: string) => written.some(({ name }) => name === page)
for (const page of chosen)
  if (!isOnTree(page)) {
    console.error(`There's no page content/docs/${page}.mdx`)
    process.exit(1)
  }

const pages = written.filter(({ source }) => isNew(source))
const old = written.filter(({ source }) => !isNew(source))
const newPage = new Map(pages.map((page) => [page.name, page]))

const { checked, problems: siteProblems } = checkSite(
  new Map(pages.map(({ name, source }) => [name, source])),
  {
    comingPages: new Set(comingPages),
    reference: referenceAnchors,
    hasExample,
  },
)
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
const coverage = checkCoverage(checked, api, uncovered, notTaught)

/** Entries of the lists in this folder that are done. */
const done = {
  'uncovered.ts': coverage.stale.uncovered,
  'not-taught.ts': coverage.stale.notTaught,
  'old-pages.ts': oldPages.filter(
    (page) => !old.some(({ name }) => name === page),
  ),
  'coming-pages.ts': comingPages.filter((page) => newPage.has(page)),
}

const problems = [
  ...[...siteProblems, ...sampleProblems, ...coverage.problems].map(
    ({ page, ...problem }) => ({
      page,
      file: newPage.get(page)?.path ?? page,
      ...problem,
    }),
  ),
  ...old.flatMap(({ name, path }) => {
    const report = (rule: string, message: string) => [
      { page: name, file: path, line: 1, rule, message },
    ]
    const replacement = newPage.get(name)
    if (replacement)
      return report(
        'replaced',
        `Delete this file: ${replacement.path} replaces it`,
      )
    return oldPages.includes(name)
      ? []
      : report(
          'frontmatter',
          'Give the page a kind: tutorial, component, guide or concept',
        )
  }),
  ...coverage.missing.map((name) => ({
    page: undefined,
    file: 'check/uncovered.ts',
    line: 1,
    rule: 'coverage',
    message: `No page explains ${name}. Explain it and name it in the page's covers, or give a reason not to in check/not-taught.ts`,
  })),
  ...Object.entries(done).flatMap(([file, names]) => {
    const path = join(import.meta.dirname, file)
    const lines = readFileSync(path, 'utf8').split('\n')
    const isDone = (line: string) =>
      names.some((name) => line.trim() === `'${name}',`)
    if (shrink) {
      writeFileSync(path, lines.filter((line) => !isDone(line)).join('\n'))
      return []
    }
    return lines.flatMap((line, index) =>
      isDone(line)
        ? [
            {
              page: undefined,
              file: `check/${file}`,
              line: index + 1,
              rule: 'shrink',
              message: `${line.trim().slice(1, -2)} is done or gone. Run \`bun run docs:check --shrink\` to take it off the list`,
            },
          ]
        : [],
    )
  }),
].filter(({ page }) => chosen.length === 0 || (page && chosen.includes(page)))

for (const { file, line, rule, message } of problems)
  console.error(`apps/site/${file}:${line}  ${rule}  ${message}`)
if (problems.length > 0) {
  console.error(
    `\n${problems.length} to fix. The rules are in apps/site/content/STYLE.md.`,
  )
  process.exitCode = 1
} else
  console.log(
    `Checked ${chosen.length || pages.length} pages. ${old.length} are still to be rewritten.`,
  )
