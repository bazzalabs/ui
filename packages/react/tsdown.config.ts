import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsdown'
import { hasClientDirective } from './scripts/client-directive.mjs'

const ENTRIES = {
  'dropdown-menu/index': './src/dropdown-menu/index.ts',
  'command-menu/index': './src/command-menu/index.ts',
  'suggestion-menu/index': './src/suggestion-menu/index.ts',
  'kbd/index': './src/kbd/index.ts',
  'select/index': './src/select/index.ts',
  'video-player/index': './src/video-player/index.ts',
  'combobox/index': './src/combobox/index.ts',
  'context-menu/index': './src/context-menu/index.ts',
  'loaders/index': './src/loaders/index.ts',
  'internal/listbox/index': './src/internal/listbox/index.ts',
  'internal/popup-menu/index': './src/internal/popup-menu/index.ts',
}

/**
 * The adapters that only re-export Base UI (`src/utils/base-ui-*.ts`), named
 * one by one: `base-ui-field.ts` and `base-ui-composite.ts` have code and
 * `'use client'`, so they stay in their client chunks. A new re-export adapter goes here too, so it shares their
 * chunk, which `bench:dist-shape` names.
 */
const BASE_UI_ADAPTER = /\/src\/utils\/base-ui-(?:render|direction)\.ts$/

const entryModules = new Set(
  Object.values(ENTRIES).map((path) =>
    fileURLToPath(new URL(path, import.meta.url)),
  ),
)

/**
 * Whether the source module `id` starts with `'use client'`, read once per
 * build (`cache`); without a cache, at every call (in watch mode, where an
 * edit can add or drop the directive).
 */
function isClient(id: string, cache: Map<string, boolean> | null): boolean {
  let client = cache?.get(id)
  if (client === undefined) {
    try {
      client = hasClientDirective(readFileSync(id, 'utf8'))
    } catch {
      client = false
    }
    cache?.set(id, client)
  }
  return client
}

export default defineConfig((options) => {
  const cache = options.watch ? null : new Map<string, boolean>()
  return {
    entry: ENTRIES,
    format: {
      esm: {},
      // `exports` resolves types through `.d.ts` for both conditions, so the
      // CommonJS build needs no declarations of its own.
      cjs: { dts: false },
    },
    outputOptions: (output, format) => ({
      ...output,
      ...(format === 'cjs' ? { strict: true, esModule: true } : {}),
      // Rolldown drops each module's `'use client'` when it bundles. So client
      // and other modules go to chunks of their own, each split by the
      // entries that reach it as rolldown's own chunks are; every chunk is
      // all client or none, and a client chunk says `'use client'` again: a
      // Server Component can import every entry. The entries keep only their
      // own module, so no chunk imports an entry.
      codeSplitting: {
        includeDependenciesRecursively: false,
        groups: [
          {
            // The Base UI adapters that only re-export it (UI-701) get one
            // chunk of their own, the only one but the Field adapter's that
            // imports Base UI's React package in the ES module build, as
            // `bench:dist-shape` checks. (Left to the group below, the render
            // adapter would get a chunk of its own anyway, and the direction
            // adapter one shared with code.)
            name: (id: string) => (BASE_UI_ADAPTER.test(id) ? 'base-ui' : null),
            priority: 1,
          },
          {
            // Declarations (`.d.ts`) stay as rolldown chunks them.
            name: (id: string) =>
              entryModules.has(id) ||
              !/\.[jt]sx?$/.test(id) ||
              /\.d\.[cm]?ts$/.test(id)
                ? null
                : isClient(id, cache)
                  ? 'client'
                  : 'shared',
            entriesAware: true,
          },
        ],
      },
      // A group's chunk is named `<group>~<every entry that reaches it>`.
      chunkFileNames: (chunk: { name: string }) =>
        chunk.name.includes('~')
          ? String(output.chunkFileNames).replace(
              '[name]',
              chunk.name.replace(/~.*/, ''),
            )
          : String(output.chunkFileNames),
      // Rolldown starts a file with a blank line for `''`, and with nothing
      // for `undefined`.
      postBanner: (chunk: { moduleIds: string[] }) =>
        chunk.moduleIds.length > 0 &&
        chunk.moduleIds.every((id) => isClient(id, cache))
          ? '"use client";'
          : (undefined as unknown as string),
    }),
    // Rolldown's own default, set so it doesn't warn: `codeSplitting`'s
    // groups without their dependencies need it
    inputOptions: { preserveEntrySignatures: 'allow-extension' },
    target: 'es2022',
    // Keep `.js` / `.cjs` / `.d.ts`, which `exports` points at.
    fixedExtension: false,
    // Declaration maps would point at `src/`, which is not published.
    dts: { sourcemap: false, tsconfig: '../tsconfig.react-dts.json' },
    minify: !options.watch,
    sourcemap: true,
    clean: true,
    deps: {
      neverBundle: ['react', 'react-dom'],
      // `@bazza-ui/menu-core` is private (a devDependency), so dist inlines it.
      // `bench:dist-imports` checks that nothing in dist still imports it.
      alwaysBundle: [/^@bazza-ui\/menu-core(\/|$)/],
    },
    outDir: 'dist/',
    onSuccess: options.watch ? 'echo "✅ @bazza-ui/react rebuilt"' : undefined,
  }
})
