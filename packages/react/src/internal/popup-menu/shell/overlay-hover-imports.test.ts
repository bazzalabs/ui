// @vitest-environment node
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

// Only a member a trigger of which may open on hover (DropdownMenu's and
// Select's `openOnHover`) ships the hover open (UI-733): Combobox,
// SuggestionMenu and ContextMenu, whose kinds (`layer-kinds.tsx`) render our
// parts without it, ship none of `overlay-hover.ts`, menu-core's hover-open
// controller or its safe polygon. A bundle of each entry, every export kept
// as `bench:size` bundles it, and `sideEffects: false` honoured as an app's
// bundler honours it, holds none of their modules.

const entry = (name: string) =>
  fileURLToPath(new URL(`../../../${name}/index.ts`, import.meta.url))

const HOVER_OPEN =
  /\/(shell\/overlay-hover\.ts|menu-core\/src\/controllers\/(hover-open|safe-polygon)\.ts)$/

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

/** Every module of a bundle of `input`, in every chunk. */
async function bundledModules(input: string): Promise<string[]> {
  const { rolldown } = await loadRolldown()
  const bundle = await rolldown({
    input,
    external: [/^react($|\/)/, /^react-dom($|\/)/],
    resolve: { extensionAlias: { '.js': ['.ts', '.tsx', '.js'] } },
    logLevel: 'silent',
  })
  const { output } = await bundle.generate({ format: 'esm' })
  await bundle.close()
  return output.flatMap((chunk) =>
    chunk.type === 'chunk' ? (chunk.moduleIds ?? []) : [],
  )
}

/** The hover open's modules a bundle of the member `name` holds. */
async function hoverOpenOf(name: string): Promise<string[]> {
  const modules = await bundledModules(entry(name))
  // Our own layer is there, so the bundle is the member's
  expect(modules.some((id) => id.endsWith('/shell/overlay-root.tsx'))).toBe(
    true,
  )
  return modules
    .filter((id) => HOVER_OPEN.test(id))
    .map((id) => id.replace(/.*\/(react|menu-core)\/src\//, ''))
    .sort()
}

describe('the hover open', () => {
  it.each([
    'combobox',
    'suggestion-menu',
    'context-menu',
  ])('is not in %s', async (name) => {
    expect(await hoverOpenOf(name)).toEqual([])
  }, 30_000)

  it.each([
    'dropdown-menu',
    'select',
  ])('is in %s, whose trigger opens on hover', async (name) => {
    expect(await hoverOpenOf(name)).toEqual([
      'controllers/hover-open.ts',
      'controllers/safe-polygon.ts',
      'internal/popup-menu/shell/overlay-hover.ts',
    ])
  }, 30_000)
})
