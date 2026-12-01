// @vitest-environment node
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

// A dialog's path ships neither the positioner (and its placement on
// `@floating-ui/dom`) nor the hover open (UI-700): a bundle of
// `overlay-dialog.tsx`, its every chunk (a dynamic import's too), holds
// none of their modules. Our own modules count as having side effects
// here, so a bare `import './x.js'` keeps its module in the bundle; the
// menu-core barrel's modules don't, so only what a dialog uses of it is
// in, as an app's bundler (`sideEffects: false`) would take it.

const DIALOG = fileURLToPath(new URL('./overlay-dialog.tsx', import.meta.url))

const FORBIDDEN: Array<[string, RegExp]> = [
  [
    'our positioner, hover, popover popup or trigger, or popover kinds',
    /\/shell\/(overlay-positioner|overlay-hover|overlay-hoverless|overlay-popover-popup|overlay-popup|overlay-trigger|layer-kinds|layer-kinds-hover)\.tsx?$/,
  ],
  ['menu-core’s placement', /\/menu-core\/src\/placement\//],
  [
    'menu-core’s hover open',
    /\/menu-core\/src\/controllers\/(hover-open|safe-polygon)\.ts$/,
  ],
  ['@floating-ui/dom', /\/@floating-ui\/dom\//],
]

/** What this test uses of rolldown's API. */
interface Rolldown {
  rolldown(options: Record<string, unknown>): Promise<{
    generate(options: { format: 'esm' }): Promise<{
      output: Array<{ type: 'chunk' | 'asset'; moduleIds?: string[] }>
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

/** Every module of a bundle of `entry`, in every chunk. */
async function bundledModules(entry: string): Promise<string[]> {
  const { rolldown } = await loadRolldown()
  const bundle = await rolldown({
    input: entry,
    external: [/^react($|\/)/, /^react-dom($|\/)/],
    resolve: { extensionAlias: { '.js': ['.ts', '.tsx', '.js'] } },
    treeshake: {
      moduleSideEffects: (id: string) => !id.includes('/packages/menu-core/'),
    },
    logLevel: 'silent',
  })
  const { output } = await bundle.generate({ format: 'esm' })
  await bundle.close()
  return output.flatMap((chunk) =>
    chunk.type === 'chunk' ? (chunk.moduleIds ?? []) : [],
  )
}

describe('a dialog’s path', () => {
  it('bundles neither the positioner nor the hover open', async () => {
    const modules = await bundledModules(DIALOG)
    expect(modules.some((id) => id.endsWith('/shell/overlay-root.tsx'))).toBe(
      true,
    )
    expect(
      modules.some((id) => id.endsWith('/menu-core/src/layer/layer.ts')),
    ).toBe(true)
    const found = FORBIDDEN.flatMap(([name, pattern]) =>
      modules.filter((id) => pattern.test(id)).map((id) => `${name}: ${id}`),
    )
    expect(found).toEqual([])
  }, 30_000)
})
