import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Diagnostic, Project } from 'typescript/unstable/sync'
import {
  type Look,
  looks,
  menuNames,
  menus,
  namespaceOf,
  styledFile,
  toUnstyled,
} from '../lib/menus'
import type { CodeBlock, Problem } from './page'
import { hasStyledFile, MADE_UP } from './project'

export interface PageProblem extends Problem {
  readonly page: string
}

interface Sample {
  readonly page: string
  /** The page's line with its opening fence. */
  readonly line: number
  /** `title="src/sort-menu.tsx"`. */
  readonly file: string
  readonly code: string
}

/** The files a page's reader has at one point: a new version starts when the page shows a file again. */
interface Version {
  readonly files: ReadonlyMap<string, Sample>
  /** Files the page has yet to bring in line with the one it showed again. */
  readonly stale: ReadonlySet<Sample>
  /** Samples of part of a file, by that file. */
  readonly parts: ReadonlyMap<string, readonly Sample[]>
}

/** A file we made up. */
interface Made {
  readonly name: string
  readonly text: string
  /** The samples it holds that are to be checked, each after `before` of its lines. */
  readonly samples: readonly {
    readonly sample: Sample
    readonly before: number
  }[]
}

const scope = readFileSync(join(import.meta.dirname, 'scope.tsx'), 'utf8')
const scopeNames = [...scope.matchAll(/^export declare const (\w+)/gm)].map(
  ([, name = '']) => name,
)
const scopeTypes = [
  ...scope.matchAll(/^export (?:interface|type) (\w+)/gm),
].map(([, name = '']) => name)

const DATA = 'src/data.ts'
/** What a page's files can import, unless the page shows one of its own. */
const given: ReadonlyMap<string, string> = new Map([
  [
    DATA,
    `export { issues, statuses, priorities, people, labels, film } from '${MADE_UP}/scope'
export type * from '${MADE_UP}/scope'`,
  ],
  ['src/filter-bar.tsx', `export { FilterBar } from '${MADE_UP}/scope'`],
  ['src/read-filters.ts', `export { readFilters } from '${MADE_UP}/scope'`],
  ['src/issue-columns.ts', `export { issueColumns } from '${MADE_UP}/scope'`],
])

/** What else a part may use without its import, since that's in its file, which the page may not show. */
const imports: readonly (readonly [name: string, from: string])[] = [
  ...menus.map((menu) => [namespaceOf(menu), `@/${styledFile(menu)}`] as const),
  ['VideoPlayer', '@bazza-ui/react/video-player'],
  ['Kbd', '@bazza-ui/react/kbd'],
  ['Filter', '@/components/ui/filter'],
  ['createColumnConfigHelper', '@bazza-ui/filters'],
  ['filterData', '@bazza-ui/filters'],
  ['filterRow', '@bazza-ui/filters'],
  ['getColumn', '@bazza-ui/filters'],
  ['useDataTableFilters', '@bazza-ui/filters'],
  ['useCallback', 'react'],
  ['useEffect', 'react'],
  ['useMemo', 'react'],
  ['useRef', 'react'],
  ['useState', 'react'],
]

const isFile = (code: string) => /^import\b/m.test(code)
const uses = (code: string, name: string) =>
  new RegExp(`\\b${name}\\b`).test(code)

/**
 * Prepares the TypeScript samples of every page to be compiled against the
 * packages in this repo, once with styled menus and once with unstyled ones.
 *
 * - A sample with an `import` is a file. The files a page names import each
 *   other. Shown again, a file replaces the earlier one for what comes after.
 * - Any other sample is part of its file: JSX or statements, which may use what
 *   the file has, what earlier parts of it declare, and what `scope.tsx` does.
 * - A sample marked `fragment` isn't checked.
 */
export function prepareSamples(
  pages: ReadonlyMap<string, readonly CodeBlock[]>,
  hasStyled = hasStyledFile,
) {
  /** The menus a sample needs that have no styled version yet. */
  const missingMenus = ({ code }: Sample) =>
    menus.filter(
      (menu) =>
        !hasStyled(menu) &&
        (code.includes(styledFile(menu)) ||
          (!isFile(code) && uses(code, namespaceOf(menu)))),
    )

  const files = new Map([
    ['scope.tsx', scope],
    [
      'css.d.ts',
      `declare module '*.css' { const names: Record<string, string>; export default names }`,
    ],
  ])
  const made: (Made & { readonly look: Look })[] = []
  const missing: PageProblem[] = []
  for (const [page, blocks] of pages) {
    const samples = samplesOf(page, blocks)
    const needed = new Map(
      samples
        .toReversed()
        .flatMap((sample) =>
          missingMenus(sample).map((menu) => [menu, sample]),
        ),
    )
    for (const [menu, { line }] of needed)
      missing.push({
        page,
        line,
        rule: 'no-styled-menu',
        message: `There's no styled ${menuNames[menu]} yet (registry/ui/${menu}/index.tsx), so its samples are only checked unstyled`,
      })
    for (const [index, version] of versionsOf(samples).entries())
      add(`${page}/${index}`, version)
  }
  return { files, read }

  function add(folder: string, { files: shown, stale, parts }: Version) {
    const all = [
      ...[...shown.values()].map(
        (sample): Made => ({
          name: sample.file,
          text: sample.code,
          samples: stale.has(sample) ? [] : [{ sample, before: 0 }],
        }),
      ),
      ...[...parts].map(([file, samples]) =>
        joinParts(file, shown.get(file)?.code ?? '', samples),
      ),
    ]
    const sameUnstyled = all.every(({ text }) => toUnstyled(text) === text)
    for (const look of looks) {
      if (look === 'unstyled' && sameUnstyled) continue
      for (const [name, text] of given)
        files.set(`${look}/${folder}/${name}`, text)
      for (const file of all) {
        const name = `${look}/${folder}/${file.name}`
        const text = look === 'styled' ? file.text : toUnstyled(file.text)
        files.set(name, text)
        made.push({ name, text, samples: file.samples, look })
      }
    }
  }

  /** What the compiler has to say about the samples, at the lines of their pages. */
  function read({ program }: Project): PageProblem[] {
    const found = new Map<
      string,
      { problem: PageProblem; sample: Sample; looks: Set<Look> }
    >()
    const unstyled = new Set<Sample>()
    for (const { name, text, samples, look } of made) {
      if (samples.length === 0) continue
      if (look === 'unstyled')
        for (const { sample } of samples) unstyled.add(sample)
      const path = join(MADE_UP, name)
      const syntax = program.getSyntacticDiagnostics(path)
      // What can't be read has one mistake, and many that follow from it.
      const problems =
        syntax.length > 0
          ? syntax.slice(0, 1)
          : program.getSemanticDiagnostics(path)
      for (const { pos, code, ...problem } of problems) {
        const line = text.slice(0, pos).split('\n').length
        const at = samples.findLast(({ before }) => line > before)
        if (!at) continue
        const { sample, before } = at
        if (look === 'styled' && missingMenus(sample).length > 0) continue
        // An unclosed bracket is found after the sample, at the end of the file.
        const inSample = Math.min(line - before, sample.code.split('\n').length)
        const key = `${sample.page}:${sample.line + inSample}:${code}`
        const known = found.get(key)
        if (known) known.looks.add(look)
        else
          found.set(key, {
            sample,
            looks: new Set([look]),
            problem: {
              page: sample.page,
              line: sample.line + inSample,
              rule: 'sample',
              message:
                syntax.length > 0 && !isFile(sample.code)
                  ? `${problem.text} A sample without an import is read as JSX or statements; mark one that's neither \`fragment\``
                  : reasonOf(problem),
            },
          })
      }
    }
    return [
      ...missing,
      ...[...found.values()].map(({ problem, sample, looks: [look, other] }) =>
        !other && unstyled.has(sample) && missingMenus(sample).length === 0
          ? { ...problem, message: `Only ${look}: ${problem.message}` }
          : problem,
      ),
    ]
  }
}

/** The innermost reason of a problem, which says the most. */
const reasonOf = ({
  text,
  messageChain,
}: Pick<Diagnostic, 'text' | 'messageChain'>): string => {
  const inner = messageChain?.at(-1)
  return inner ? reasonOf(inner) : text
}

const samplesOf = (page: string, blocks: readonly CodeBlock[]): Sample[] =>
  blocks.flatMap(({ lang, meta, line, value }) => {
    const file = /\btitle="([^"]+)"/.exec(meta)?.[1]
    return /^tsx?$/.test(lang) && file && !/\bfragment\b/.test(meta)
      ? [{ page, line, file, code: value }]
      : []
  })

function versionsOf(samples: readonly Sample[]): Version[] {
  const versions: Version[] = []
  let files = new Map<string, Sample>()
  let parts = new Map<string, Sample[]>()
  let stale = new Set<Sample>()
  for (const sample of samples) {
    // A page's own data has nothing to import.
    if (!isFile(sample.code) && sample.file !== DATA) {
      parts.set(sample.file, [...(parts.get(sample.file) ?? []), sample])
      continue
    }
    if (files.has(sample.file)) {
      versions.push({ files, stale, parts })
      stale = new Set(files.values())
      files = new Map(files)
      parts = new Map()
    }
    files.set(sample.file, sample)
  }
  // By the end of the page every file has to work with the others.
  versions.push({ files, stale: new Set(), parts })
  return versions
}

/** Puts the parts of a file under it, each in a block inside the one before. */
function joinParts(
  file: string,
  fileText: string,
  parts: readonly Sample[],
): Made {
  const code = parts.map((part) =>
    part.code
      .replace(/^export (?:default )?/gm, '')
      // Two elements in a row are two statements.
      .replace(/^<(?!\/)/gm, ';<'),
  )
  // The file's own names win: it may declare its `issues`.
  const isFree = (name: string) =>
    code.some((text) => uses(text, name)) && !declares(fileText, name)
  const lines = [
    ...imports
      .filter(([name]) => isFree(name))
      .map(([name, from]) => `import { ${name} } from '${from}'`),
    `import { ${scopeNames.filter(isFree).join(', ')} } from '${MADE_UP}/scope'`,
    `import type { ${scopeTypes.filter(isFree).join(', ')} } from '${MADE_UP}/scope'`,
    ...fileText.split('\n'),
    'export async function parts() {',
  ]
  const samples: { sample: Sample; before: number }[] = []
  for (const [index, sample] of parts.entries()) {
    lines.push('{')
    samples.push({ sample, before: lines.length })
    lines.push(...(code[index] ?? '').split('\n'))
  }
  lines.push('}'.repeat(parts.length + 1))
  return {
    name: file.replace(/(\.tsx?)$/, '.parts$1'),
    text: lines.join('\n'),
    samples,
  }
}

/** Whether a file imports a name, or declares it outside its functions. */
const declares = (file: string, name: string) =>
  [
    ...file.matchAll(/^import\b[\s\S]*?\bfrom\b/gm),
    ...file.matchAll(
      /^(?:export )?(?:default )?(?:async )?(?:const|let|function|class|type|interface) (?:\{[^}]*\}|\[[^\]]*\]|\w+)/gm,
    ),
  ].some(([text]) => uses(text, name))
