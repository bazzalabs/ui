/**
 * Registry Index
 *
 * Hand-maintained index of the examples, each with React.lazy() for
 * code-splitting. This enables the docs to dynamically load examples without
 * bundling them all upfront.
 *
 * Examples are organized by tier, mirroring the filesystem:
 *
 *   examples.components['dropdown-menu'].basic
 *   → registry/examples/styled/dropdown-menu/basic/index.tsx
 *
 *   examples.primitives['dropdown-menu'].basic   (future)
 *   → registry/examples/primitives/dropdown-menu/basic/index.tsx
 *
 * The public name (used by `<Example name="..." />` in MDX) is derived as
 * `{group}-{key}` (e.g. `dropdown-menu-basic`) unless overridden, so the same
 * name can resolve to a different variant per docs tier.
 */

import * as React from 'react'
import type { Tier } from '@/lib/page-format'

// =============================================================================
// Types
// =============================================================================

interface RegistryEntry {
  name: string
  /** Docs tier this entry belongs to */
  tier: Tier
  component: React.LazyExoticComponent<React.ComponentType<unknown>>
  files: string[]
}

type RegistryIndex = Record<string, RegistryEntry>

// =============================================================================
// Example authoring helpers
// =============================================================================
//
// Standard example (folder with index.tsx), 1 line:
//
//   basic: ex(() => import('@/registry/examples/styled/dropdown-menu/basic')),
//
// Multi-file example — extra files are relative to the example directory and
// shown as tabs in the code viewer, after index.tsx:
//
//   search: ex(
//     () => import('@/registry/examples/styled/dropdown-menu/search'),
//     { extraFiles: ['data.ts'] },
//   ),
//
// Irregular entries (flat files, custom public names) can override `name` and
// `files` (paths relative to the tier's folder in `registry/examples`).
//
// The `import()` specifier must stay a static string literal so the bundler
// can code-split each example into its own chunk.

type ExampleLoader = () => Promise<{ default: React.ComponentType<unknown> }>

interface ExampleOptions {
  /**
   * Extra files inside the example directory (after index.tsx),
   * shown as tabs in the code viewer.
   */
  extraFiles?: string[]
  /** Override the public registry name (defaults to `{group}-{key}`) */
  name?: string
  /**
   * Override the full file list.
   * Paths are relative to the tier's folder in `registry/examples`.
   */
  files?: string[]
}

interface ExampleDef extends ExampleOptions {
  load: ExampleLoader
}

function ex(load: ExampleLoader, options: ExampleOptions = {}): ExampleDef {
  return { load, ...options }
}

type ExampleGroupDefs = Record<string, Record<string, ExampleDef>>

type BuiltExamples<T extends ExampleGroupDefs> = {
  [G in keyof T]: { [K in keyof T[G]]: RegistryEntry }
}

/** Each tier's folder in `registry/examples`. */
const tierFolders = {
  components: 'styled',
  primitives: 'primitives',
} satisfies Record<Tier, string>

/**
 * Builds full registry entries from terse example definitions, deriving the
 * public name, tier, and file paths from the entry's position in the tree.
 */
function defineExamples<T extends ExampleGroupDefs>(
  tier: Tier,
  groups: T,
): BuiltExamples<T> {
  const built: Record<string, Record<string, RegistryEntry>> = {}

  for (const [group, defs] of Object.entries(groups)) {
    const builtGroup: Record<string, RegistryEntry> = {}

    for (const [key, def] of Object.entries(defs)) {
      const tierRoot = `registry/examples/${tierFolders[tier]}`
      const dir = `${tierRoot}/${group}/${key}`

      const files = def.files
        ? def.files.map((file) => `${tierRoot}/${file}`)
        : [
            `${dir}/index.tsx`,
            ...(def.extraFiles ?? []).map((file) => `${dir}/${file}`),
          ]

      builtGroup[key] = {
        name: def.name ?? `${group}-${key}`,
        tier,
        component: React.lazy(def.load),
        files,
      }
    }

    built[group] = builtGroup
  }

  return built as BuiltExamples<T>
}

/** Flattens a tier's groups into a public-name → entry lookup map. */
function flattenExamples(
  groups: Record<string, Record<string, RegistryEntry>>,
): RegistryIndex {
  const flat: RegistryIndex = {}

  for (const group of Object.values(groups)) {
    for (const entry of Object.values(group)) {
      if (flat[entry.name]) {
        throw new Error(
          `Duplicate example name "${entry.name}" in registry tier "${entry.tier}"`,
        )
      }
      flat[entry.name] = entry
    }
  }

  return flat
}

// =============================================================================
// Examples
// =============================================================================

const examples = {
  components: defineExamples('components', {
    'dropdown-menu': {
      basic: ex(() => import('@/registry/examples/styled/dropdown-menu/basic')),
      'close-on-click': ex(
        () => import('@/registry/examples/styled/dropdown-menu/close-on-click'),
      ),
      'detached-triggers': ex(
        () =>
          import('@/registry/examples/styled/dropdown-menu/detached-triggers'),
      ),
      'link-item': ex(
        () => import('@/registry/examples/styled/dropdown-menu/link-item'),
      ),
      'hidden-input': ex(
        () => import('@/registry/examples/styled/dropdown-menu/hidden-input'),
      ),
      checkbox: ex(
        () => import('@/registry/examples/styled/dropdown-menu/checkbox'),
      ),
      'checkbox-group': ex(
        () => import('@/registry/examples/styled/dropdown-menu/checkbox-group'),
      ),
      'drag-selection': ex(
        () => import('@/registry/examples/styled/dropdown-menu/drag-selection'),
      ),
      radio: ex(() => import('@/registry/examples/styled/dropdown-menu/radio')),
      submenu: ex(
        () => import('@/registry/examples/styled/dropdown-menu/submenu'),
      ),
      'subpage-linear': ex(
        () => import('@/registry/examples/styled/dropdown-menu/subpage-linear'),
        { extraFiles: ['components.tsx', 'icons.tsx'] },
      ),
      subpage: ex(
        () => import('@/registry/examples/styled/dropdown-menu/subpage'),
      ),
      'linear-subpage-label-creation': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/linear-subpage-label-creation'
          ),
      ),
      search: ex(
        () => import('@/registry/examples/styled/dropdown-menu/search'),
        { extraFiles: ['data.ts'] },
      ),
      'deep-search': ex(
        () => import('@/registry/examples/styled/dropdown-menu/deep-search'),
      ),
      'deep-search-linear': ex(
        () =>
          import('@/registry/examples/styled/dropdown-menu/deep-search-linear'),
        { extraFiles: ['components.tsx', 'icons.tsx'] },
      ),
      'tree-linear': ex(
        () => import('@/registry/examples/styled/dropdown-menu/tree-linear'),
        { extraFiles: ['components.tsx', 'icons.tsx'] },
      ),
      'deep-search-subpages-linear': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/deep-search-subpages-linear'
          ),
        { extraFiles: ['components.tsx', 'icons.tsx'] },
      ),
      'deep-search-linear-async': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/deep-search-linear-async'
          ),
        { extraFiles: ['components.tsx', 'icons.tsx'] },
      ),
      'deep-search-linear-async-tanstack': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/deep-search-linear-async-tanstack'
          ),
        { extraFiles: ['components.tsx', 'icons.tsx'] },
      ),
      'async-deep-search': ex(
        () =>
          import('@/registry/examples/styled/dropdown-menu/async-deep-search'),
      ),
      virtualized: ex(
        () => import('@/registry/examples/styled/dropdown-menu/virtualized'),
      ),
      gifi: ex(() => import('@/registry/examples/styled/dropdown-menu/gifi'), {
        extraFiles: ['data.ts'],
      }),
      'virtualized-groups': ex(
        () =>
          import('@/registry/examples/styled/dropdown-menu/virtualized-groups'),
      ),
      'virtualized-advanced': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/virtualized-advanced'
          ),
      ),
      async: ex(() => import('@/registry/examples/styled/dropdown-menu/async')),
      'footer-actions': ex(
        () => import('@/registry/examples/styled/dropdown-menu/footer-actions'),
      ),
      'header-toolbar': ex(
        () => import('@/registry/examples/styled/dropdown-menu/header-toolbar'),
      ),

      // Guide snippets: flat files with stable slash-namespaced public names
      'guides/your-first-menu/surface-hidden-input': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/guides/your-first-menu/surface-hidden-input'
          ),
        {
          name: 'guides/dropdown-menu/your-first-menu/surface-hidden-input',
          files: [
            'dropdown-menu/guides/your-first-menu/surface-hidden-input.tsx',
          ],
        },
      ),
      'guides/your-first-menu/01-initial': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/guides/your-first-menu/items-01'
          ),
        {
          name: 'guides/dropdown-menu/your-first-menu/01-initial',
          files: ['dropdown-menu/guides/your-first-menu/items-01.tsx'],
        },
      ),
      'guides/your-first-menu/items-02': ex(
        () =>
          import(
            '@/registry/examples/styled/dropdown-menu/guides/your-first-menu/items-02'
          ),
        {
          name: 'guides/dropdown-menu/your-first-menu/items-02',
          files: ['dropdown-menu/guides/your-first-menu/items-02.tsx'],
        },
      ),
    },

    select: {
      basic: ex(() => import('@/registry/examples/styled/select/basic')),
      groups: ex(() => import('@/registry/examples/styled/select/groups')),
      search: ex(() => import('@/registry/examples/styled/select/search')),
      form: ex(() => import('@/registry/examples/styled/select/form')),
      'object-values': ex(
        () => import('@/registry/examples/styled/select/object-values'),
      ),
    },

    'context-menu': {
      basic: ex(() => import('@/registry/examples/styled/context-menu/basic')),
    },
    combobox: {
      basic: ex(() => import('@/registry/examples/styled/combobox/basic')),
    },

    'video-player': {
      linear: ex(
        () => import('@/registry/examples/styled/video-player/linear'),
        { extraFiles: ['icons.tsx'] },
      ),
      modern: ex(
        () => import('@/registry/examples/styled/video-player/modern'),
        { extraFiles: ['icons.tsx'] },
      ),
      youtube: ex(
        () => import('@/registry/examples/styled/video-player/youtube'),
        { extraFiles: ['icons.tsx'] },
      ),
    },
    'command-menu': {
      basic: ex(() => import('@/registry/examples/styled/command-menu/basic')),
      'link-item': ex(
        () => import('@/registry/examples/styled/command-menu/link-item'),
      ),
      linear: ex(
        () => import('@/registry/examples/styled/command-menu/linear'),
        { extraFiles: ['components.tsx', 'icons.tsx'] },
      ),
    },
    'suggestion-menu': {
      textarea: ex(
        () => import('@/registry/examples/styled/suggestion-menu/textarea'),
      ),
      mentions: ex(
        () => import('@/registry/examples/styled/suggestion-menu/mentions'),
      ),
      'slash-commands': ex(
        () =>
          import('@/registry/examples/styled/suggestion-menu/slash-commands'),
      ),
      emoji: ex(
        () => import('@/registry/examples/styled/suggestion-menu/emoji'),
      ),
      async: ex(
        () => import('@/registry/examples/styled/suggestion-menu/async'),
      ),
    },
  }),

  // Unstyled example variants live here as primitives docs pages adopt them.
  // A primitives example with the same `{group}-{key}` as a components example
  // is resolved automatically on `/docs/primitives/*` pages.
  primitives: defineExamples('primitives', {
    'dropdown-menu': {
      basic: ex(
        () => import('@/registry/examples/primitives/dropdown-menu/basic'),
      ),
    },
    'suggestion-menu': {
      textarea: ex(
        () => import('@/registry/examples/primitives/suggestion-menu/textarea'),
      ),
    },
  }),
}

/** Flat public-name → entry lookup maps, one per tier. */
const examplesByTier: Record<Tier, RegistryIndex> = {
  components: flattenExamples(examples.components),
  primitives: flattenExamples(examples.primitives),
}

/**
 * Get an example entry by public name.
 *
 * When `tier` is provided, that tier is preferred and the other tier is used
 * as a fallback — so tiered docs pages automatically pick up a tier-specific
 * variant when one exists, without changing MDX.
 */
export function getExampleEntry(
  name: string,
  tier?: Tier,
): RegistryEntry | undefined {
  if (tier) {
    const fallback: Tier = tier === 'components' ? 'primitives' : 'components'
    return examplesByTier[tier][name] ?? examplesByTier[fallback][name]
  }

  return examplesByTier.components[name] ?? examplesByTier.primitives[name]
}
