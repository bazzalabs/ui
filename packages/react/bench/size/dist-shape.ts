/**
 * The shape of the built `dist`, pinned (UI-751).
 *
 *   bun run build && bun run bench:dist-shape
 *
 * Rolldown drops each module's `'use client'` when it bundles, so
 * `tsdown.config.ts` puts client modules and the others in chunks of their
 * own and gives a client chunk the directive back. This checks what a
 * Server Component importing an entry relies on, and the rest of `dist`'s
 * shape, and exits non-zero listing every broken rule:
 *
 * - No chunk mixes client modules with others (read from its source map),
 *   a chunk of client modules starts with `'use client'`, and no other file
 *   does, ES module and CommonJS alike. Every chunk has a source map but
 *   one with no code of its own (an entry, the Base UI adapters' chunk),
 *   which only imports and re-exports.
 * - The menu family reaches `@base-ui/react` only through its adapters
 *   (`src/utils/base-ui-*.ts`, UI-701; "Layers" in packages/react/AGENTS.md):
 *   a file a menu entry reaches imports only what an adapter takes from
 *   Base UI, and in the ES module build only from the adapters' own chunk,
 *   or from the chunk whose source map names the adapter (the Field's, the
 *   composite's).
 *   The CommonJS build requires Base UI where each module uses it, so there
 *   only the module paths are checked.
 * - Every relative import resolves to a file inside `dist`, and every path
 *   `exports` names is there.
 * - No file imports `@bazza-ui/menu-core` (private, bundled into `dist`);
 *   `bench:dist-imports` checks the declared packages.
 * - Every React factory call a chunk makes when it's loaded
 *   (`forwardRef`, `createContext`, `memo`, `lazy`) is still marked
 *   `@__PURE__` after the minifier (UI-733; `bazza/pure-annotation` marks
 *   them in `src`): `dist` puts many modules in one chunk, and an app's
 *   bundler drops a part it doesn't use only when the call that builds it
 *   is marked pure. ES module and CommonJS alike.
 * - The declarations stay bundled per entry (a `.d.ts` beside each entry,
 *   and shared chunks at the root): one per module would put types an
 *   entry doesn't export by name where a consumer's own declarations can't
 *   name them (TS2883).
 */
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Glob } from 'bun'
import { hasClientDirective as usesClient } from '../../scripts/client-directive.mjs'

const ROOT = new URL('../../', import.meta.url).pathname
const SRC = join(ROOT, 'src')
const DIST = join(ROOT, 'dist')

const failures: string[] = []
const fail = (message: string) => failures.push(message)

const read = (path: string) => Bun.file(path).text()
async function files(root: string, pattern: string): Promise<string[]> {
  const found: string[] = []
  for await (const file of new Glob(pattern).scan(root)) found.push(file)
  return found.sort()
}

const pkg = await Bun.file(join(ROOT, 'package.json')).json()
const exportsMap = pkg.exports as Record<string, Record<string, string>>
/** Whether a built file has no code of its own: imports and exports alone. */
const codeless = (code: string) =>
  code
    .replace(/"use (?:client|strict)";?/g, '')
    .replace(
      /\bimport\s*(?:\{[^}]*\}|\*\s*as\s*[\w$]+|[\w$]+)?\s*(?:from\s*)?["'][^"']*["'];?/g,
      '',
    )
    .replace(/\bexport\s*\{[^}]*\}(?:\s*from\s*["'][^"']*["'])?;?/g, '')
    .replace(/\/\/#\s*sourceMappingURL=\S*/g, '')
    .trim() === ''

const entryFiles = new Set(
  Object.values(exportsMap)
    .flatMap((conditions) => Object.values(conditions))
    .map((target) => relative(DIST, join(ROOT, target))),
)

// --- 'use client' ------------------------------------------------------------

const clientSources = new Map<string, boolean>()
async function isClientSource(path: string): Promise<boolean | undefined> {
  let client = clientSources.get(path)
  if (client === undefined) {
    if (!existsSync(path)) return undefined
    client = usesClient(await read(path))
    clientSources.set(path, client)
  }
  return client
}

let clientChunks = 0
for (const extension of ['js', 'cjs'] as const) {
  for (const file of await files(DIST, `**/*.${extension}`)) {
    const directive = usesClient(await read(join(DIST, file)))
    const map = join(DIST, `${file}.map`)
    if (!existsSync(map)) {
      if (
        !entryFiles.has(file) &&
        !/^rolldown-runtime-/.test(file) &&
        !codeless(await read(join(DIST, file)))
      ) {
        fail(`dist/${file} has no source map`)
      }
      if (directive) fail(`dist/${file} has 'use client', but no source module`)
      continue
    }
    const client: string[] = []
    const other: string[] = []
    for (const source of (await Bun.file(map).json()).sources as string[]) {
      const path = resolve(DIST, dirname(file), source)
      const isClient = await isClientSource(path)
      if (isClient === undefined) {
        fail(`dist/${file}'s source map names ${source}, which isn't there`)
      } else {
        ;(isClient ? client : other).push(relative(ROOT, path))
      }
    }
    if (client.length > 0 && other.length > 0) {
      fail(
        `dist/${file} mixes client modules (${client.slice(0, 2).join(', ')}) with others (${other.slice(0, 2).join(', ')})`,
      )
    } else if (client.length > 0) {
      clientChunks++
      if (!directive)
        fail(`dist/${file}'s modules are client, it lacks 'use client'`)
    } else if (directive) {
      fail(`dist/${file} has 'use client', none of its modules do`)
    }
  }
}
if (clientChunks === 0) fail('found no chunk of client modules in dist')

// --- Imports -----------------------------------------------------------------

const SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g
const distFiles = await files(DIST, '**/*.{js,cjs,d.ts}')
for (const file of distFiles) {
  const code = await read(join(DIST, file))
  for (const match of code.matchAll(SPECIFIER)) {
    const specifier = match[1] ?? ''
    if (/^@bazza-ui\/menu-core(\/|$)/.test(specifier)) {
      fail(`dist/${file} imports ${specifier}, which is private`)
    }
    if (!specifier.startsWith('.')) continue
    const target = resolve(DIST, dirname(file), specifier)
    if (relative(DIST, target).startsWith('..')) {
      fail(`dist/${file} imports ${specifier}, outside dist`)
    } else if (
      !existsSync(target) &&
      !existsSync(`${target}.d.ts`) &&
      !existsSync(target.replace(/\.js$/, '.d.ts'))
    ) {
      fail(`dist/${file} imports ${specifier}, which isn't there`)
    }
  }
}

// --- Base UI -----------------------------------------------------------------

/** What each adapter takes from `@base-ui/react`: path, then names. */
const adapters = new Map<string, Map<string, Set<string>>>()
for (const file of await files(join(SRC, 'utils'), 'base-ui-*.ts')) {
  const takes = new Map<string, Set<string>>()
  for (const match of (await read(join(SRC, 'utils', file))).matchAll(
    /\b(?:import|export)\s*(?:type\s+)?\{([^}]*)\}\s*from\s*'(@base-ui\/react[^']*)'/g,
  )) {
    const names = takes.get(match[2] ?? '') ?? new Set<string>()
    for (const specifier of (match[1] ?? '').split(',')) {
      const name = specifier
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0]
      if (name) names.add(name)
    }
    takes.set(match[2] ?? '', names)
  }
  adapters.set(`src/utils/${file}`, takes)
}
if (adapters.size === 0) fail('found no Base UI adapter in src/utils')

/** The files a menu entry reaches (every entry but `kbd` and `video-player`). */
const menuFiles = new Set<string>()
const reach = async (file: string) => {
  if (menuFiles.has(file) || !existsSync(join(DIST, file))) return
  menuFiles.add(file)
  for (const match of (await read(join(DIST, file))).matchAll(SPECIFIER)) {
    const specifier = match[1] ?? ''
    if (specifier.startsWith('.')) {
      await reach(relative(DIST, resolve(DIST, dirname(file), specifier)))
    }
  }
}
for (const [path, conditions] of Object.entries(exportsMap)) {
  if (path === './kbd' || path === './video-player') continue
  for (const target of [conditions.import, conditions.require]) {
    if (target) await reach(relative(DIST, join(ROOT, target)))
  }
}

let throughAdapters = 0
for (const file of [...menuFiles].sort()) {
  const code = await read(join(DIST, file))
  const map = join(DIST, `${file}.map`)
  const sources = existsSync(map)
    ? ((await Bun.file(map).json()).sources as string[]).map((source) =>
        relative(ROOT, resolve(DIST, dirname(file), source)),
      )
    : []
  const imports = file.endsWith('.cjs')
    ? [
        ...code.matchAll(/\brequire\s*\(\s*["'](@base-ui\/react[^"']*)["']/g),
      ].map((match) => ({ path: match[1] ?? '', names: null }))
    : [
        ...code.matchAll(
          /\b(?:import|export)\s*(\{[^}]*\}|\*(?:\s*as\s*[\w$]+)?|[\w$]+)?\s*(?:from\s*)?["'](@base-ui\/react[^"']*)["']/g,
        ),
      ].map((match) => ({
        path: match[2] ?? '',
        names: (match[1] ?? '').startsWith('{')
          ? (match[1] ?? '')
              .slice(1, -1)
              .split(',')
              .map((specifier) => specifier.trim().split(/\s+as\s+/)[0] ?? '')
              .filter(Boolean)
          : ['*'],
      }))
  for (const { path, names } of imports) {
    const takers = [...adapters].filter(([, takes]) => takes.has(path))
    if (takers.length === 0) {
      fail(`dist/${file} imports ${path}, which no Base UI adapter takes`)
      continue
    }
    if (names === null) continue
    for (const name of names) {
      if (!takers.some(([, takes]) => takes.get(path)?.has(name))) {
        fail(
          `dist/${file} imports ${name} from ${path}, which no Base UI adapter takes`,
        )
      }
    }
    const adaptersChunk = /^base-ui-[^/]*\.js$/.test(file) && codeless(code)
    if (
      !adaptersChunk &&
      !takers.some(([adapter]) => sources.includes(adapter))
    ) {
      fail(
        `dist/${file} imports ${path} itself, not through an adapter (its modules: ${sources.slice(0, 2).join(', ')})`,
      )
    } else {
      throughAdapters++
    }
  }
}
if (throughAdapters === 0) fail('found no Base UI import through an adapter')

// --- Pure annotations --------------------------------------------------------

/** The ESTree nodes this check reads, as rolldown's parser gives them. */
interface Node {
  type: string
  start: number
  callee?: Node
  property?: Node
  name?: string
  computed?: boolean
  [key: string]: unknown
}

/** Rolldown's parser (`rolldown/parseAst`), from tsdown's own rolldown. */
async function loadParseAst(): Promise<
  (code: string, options: null, filename: string) => Node
> {
  const require = createRequire(import.meta.url)
  const path = createRequire(require.resolve('tsdown')).resolve(
    'rolldown/parseAst',
  )
  return (await import(pathToFileURL(path).href)).parseAst
}

const REACT_FACTORIES = new Set(['forwardRef', 'createContext', 'memo', 'lazy'])
const PURE = /\/\*\s*[#@]__PURE__\s*\*\/\s*$/
const FUNCTIONS = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
])

/** The React factory `call` makes (`g.forwardRef(…)`), if any. */
function reactFactory(call: Node): string | undefined {
  let callee = call.callee
  // CommonJS calls an import as `(0, react.forwardRef)(…)`
  if (callee?.type === 'SequenceExpression') {
    callee = (callee.expressions as Node[]).at(-1)
  }
  const name =
    callee?.type === 'MemberExpression' && !callee.computed
      ? callee.property?.name
      : callee?.type === 'Identifier'
        ? callee.name
        : undefined
  return name && REACT_FACTORIES.has(name) ? name : undefined
}

const parseAst = await loadParseAst()
let pureFactories = 0
for (const file of await files(DIST, '**/*.{js,cjs}')) {
  const code = await read(join(DIST, file))
  // What a chunk runs when it's loaded: everything outside a function body
  const stack: unknown[] = [parseAst(code, null, file)]
  while (stack.length > 0) {
    const node = stack.pop() as Node | null
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') {
      continue
    }
    if (FUNCTIONS.has(node.type)) continue
    if (node.type === 'CallExpression') {
      const factory = reactFactory(node)
      if (factory) {
        const before = code.slice(Math.max(0, node.start - 64), node.start)
        if (PURE.test(before)) {
          pureFactories++
        } else {
          const line = code.slice(0, node.start).split('\n').length
          fail(
            `dist/${file}:${line} calls ${factory} when it's loaded without @__PURE__, so an app keeps what it builds even unused`,
          )
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent') continue
      if (Array.isArray(value)) stack.push(...value)
      else if (value && typeof value === 'object') stack.push(value)
    }
  }
}
if (pureFactories === 0) fail('found no React factory call marked pure in dist')

// --- Declarations ------------------------------------------------------------

for (const file of await files(DIST, '**/*.d.ts')) {
  const atRoot = !file.includes('/')
  if (!atRoot && !file.endsWith('/index.d.ts')) {
    fail(`dist/${file}: declarations are no longer bundled per entry`)
  }
}

for (const [path, conditions] of Object.entries(exportsMap)) {
  for (const target of Object.values(conditions)) {
    if (!existsSync(join(ROOT, target))) {
      fail(`exports["${path}"] names ${target}, which isn't in dist`)
    }
  }
}

if (failures.length > 0) {
  console.error(`dist's shape is broken:\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
console.log(
  `dist has ${clientChunks} chunks of client modules, each with 'use client', none mixed (ES module and CommonJS), ${distFiles.length} files' imports inside dist, the ${menuFiles.size} files the menu entries reach import Base UI's React package only through its ${adapters.size} adapters, and its ${pureFactories} React factory calls are marked pure`,
)
