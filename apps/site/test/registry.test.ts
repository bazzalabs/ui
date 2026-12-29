import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Combobox as ComboboxPrimitive } from '@bazza-ui/react/combobox'
import { CommandMenu as CommandMenuPrimitive } from '@bazza-ui/react/command-menu'
import { ContextMenu as ContextMenuPrimitive } from '@bazza-ui/react/context-menu'
import { DropdownMenu as DropdownMenuPrimitive } from '@bazza-ui/react/dropdown-menu'
import { Select as SelectPrimitive } from '@bazza-ui/react/select'
import { SuggestionMenu as SuggestionMenuPrimitive } from '@bazza-ui/react/suggestion-menu'
import { expect, test } from 'vitest'
import { type RegistryItem, replaceRegistryPaths } from '../lib/registry-utils'
import { Combobox } from '../registry/ui/combobox'
import { CommandMenu } from '../registry/ui/command-menu'
import { ContextMenu } from '../registry/ui/context-menu'
import { DropdownMenu } from '../registry/ui/dropdown-menu'
import { Select } from '../registry/ui/select'
import { SuggestionMenu } from '../registry/ui/suggestion-menu'
import registry from '../registry.json'

test.each([
  ['dropdown-menu', DropdownMenu, DropdownMenuPrimitive, []],
  ['context-menu', ContextMenu, ContextMenuPrimitive, []],
  ['command-menu', CommandMenu, CommandMenuPrimitive, ['Kbd']],
  ['suggestion-menu', SuggestionMenu, SuggestionMenuPrimitive, ['Shortcut']],
  ['select', Select, SelectPrimitive, []],
  ['combobox', Combobox, ComboboxPrimitive, []],
])('the styled %s has the parts of its primitive', (_, styled, primitive, additions) => {
  expect(Object.keys(styled).sort()).toEqual(
    [...Object.keys(primitive), ...additions].sort(),
  )
})

const items = registry.items as RegistryItem[]
const itemNamed = (name: string) => items.find((item) => item.name === name)

/** The files that installing an item writes, by their path in the app, without the extension. */
const installedPaths = (item: RegistryItem): string[] => [
  ...(item.files ?? []).map(({ target }) => target.replace(/\.tsx?$/, '')),
  ...(item.registryDependencies ?? []).flatMap((name) => {
    const ours = itemNamed(name)
    return ours ? installedPaths(ours) : [`components/ui/${name}`]
  }),
]

/** What every app that `shadcn init` has set up can import. */
const always = ['react', 'lib/utils']

test.each(items)('$name declares or ships what its files import', (item) => {
  const installed = [...always, ...installedPaths(item)]
  const packages = (item.dependencies ?? []).map((dependency) =>
    dependency.replace(/(?<=.)@.*/, ''),
  )
  const missing = (item.files ?? []).flatMap(({ path, target }) => {
    const source = replaceRegistryPaths(
      readFileSync(join(import.meta.dirname, '..', path), 'utf8'),
    )
    return [...source.matchAll(/\b(?:from|import)\s*\(?'(.+?)'/g)]
      .map(([, specifier = '']) => specifier)
      .filter((specifier) => {
        const file = specifier.startsWith('.')
          ? join(target, '..', specifier)
          : specifier.replace(/^@\//, '')
        const [scopeOrName = '', name] = specifier.split('/')
        const npmPackage = scopeOrName.startsWith('@')
          ? `${scopeOrName}/${name}`
          : scopeOrName
        return !(
          installed.includes(file) ||
          installed.includes(`${file}/index`) ||
          packages.includes(npmPackage)
        )
      })
      .map((specifier) => `${target}: ${specifier}`)
  })
  expect(missing).toEqual([])
})
