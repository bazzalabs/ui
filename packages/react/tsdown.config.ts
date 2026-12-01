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
