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
 *   does, ES module and CommonJS alike. Every chunk has a source map; an
 *   entry, which only re-exports, has none.
 * - Every relative import resolves to a file inside `dist`, and every path
 *   `exports` names is there.
 * - No file imports `@bazza-ui/menu-core` (private, bundled into `dist`);
 *   `bench:dist-imports` checks the declared packages.
 * - The declarations stay bundled per entry (a `.d.ts` beside each entry,
 *   and shared chunks at the root): one per module would put types an
 *   entry doesn't export by name where a consumer's own declarations can't
 *   name them (TS2883).
 */
import { existsSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { Glob } from 'bun'
import { hasClientDirective as usesClient } from '../../scripts/client-directive.mjs'

const ROOT = new URL('../../', import.meta.url).pathname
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
      if (!entryFiles.has(file) && !/^rolldown-runtime-/.test(file)) {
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
  `dist has ${clientChunks} chunks of client modules, each with 'use client', none mixed (ES module and CommonJS), and ${distFiles.length} files' imports inside dist`,
)
