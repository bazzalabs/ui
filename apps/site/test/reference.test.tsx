import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as filters from '@bazza-ui/filters'
import * as tanstackTable from '@bazza-ui/filters/tanstack-table'
import * as combobox from '@bazza-ui/react/combobox'
import * as commandMenu from '@bazza-ui/react/command-menu'
import * as contextMenu from '@bazza-ui/react/context-menu'
import * as dropdownMenu from '@bazza-ui/react/dropdown-menu'
import * as kbd from '@bazza-ui/react/kbd'
import * as loaders from '@bazza-ui/react/loaders'
import * as select from '@bazza-ui/react/select'
import * as suggestionMenu from '@bazza-ui/react/suggestion-menu'
import * as videoPlayer from '@bazza-ui/react/video-player'
import type { ReactNode } from 'react'
import { prerender } from 'react-dom/static'
import { describe, expect, test } from 'vitest'
import { compile } from '../check/project'
import {
  exportedNames,
  formatted,
  readReference,
  referenceFile,
  referenceSource,
} from '../check/reference'
import { ReferenceBody } from '../components/reference-page'
import { anchorsOf, entries, type List } from '../lib/reference'
import {
  alsoIn,
  explainedIn,
  placesOn,
  referencePage,
} from '../lib/reference-data'
import { referenceMarkdown } from '../lib/reference-markdown'
import * as filter from '../registry/ui/filter'
import * as filterMenu from '../registry/ui/filter/dropdown-menu'

const file = join(import.meta.dirname, '../.types/reference.json')
const fromSource = compile(
  new Map([[referenceFile, referenceSource]]),
  (project) => ({
    reference: readReference(project),
    names: exportedNames(project),
  }),
)

async function rendered(node: ReactNode) {
  const { prelude } = await prerender(node)
  return new Response(prelude).text()
}

/** What each import has when it runs. */
const modules: Record<string, readonly object[]> = {
  'dropdown-menu': [dropdownMenu],
  'command-menu': [commandMenu],
  'suggestion-menu': [suggestionMenu],
  select: [select],
  'context-menu': [contextMenu],
  combobox: [combobox],
  loaders: [loaders],
  kbd: [kbd],
  'video-player': [videoPlayer],
  filters: [filters],
  'filters-component': [filter, filterMenu],
  'tanstack-table': [tanstackTable],
}

/** Parts that have no props, state, attributes or variables of their own. */
const bare: Record<string, readonly string[]> = {
  'dropdown-menu': ['Header', 'FocusZone', 'Footer'],
  'context-menu': ['Header', 'FocusZone', 'Footer'],
  'command-menu': ['Header', 'FocusZone', 'Footer'],
  'suggestion-menu': ['Header', 'Footer'],
  'video-player': [
    'VolumeSliderControl',
    'VolumeSliderTrack',
    'VolumeSliderRange',
    'VolumeSliderThumb',
    'SeekSliderControl',
    'SeekSliderTrack',
    'SeekSliderThumb',
    'SeekSliderPreviewTooltipPopup',
  ],
  'filters-component': ['Root', 'ListMobileContainer'],
}

/** Parts with a state whose attributes the packages list nowhere. */
const unlisted = new Set([
  'CommandMenu.Backdrop',
  'CommandMenu.Popup',
  'CommandMenu.Trigger',
  'VideoPlayer.BufferedIndicator',
  'VideoPlayer.SeekSliderBuffered',
  'VideoPlayer.SeekSliderHover',
  'VideoPlayer.SeekSliderProgress',
])

test('the committed reference is what the source says now', async () => {
  const written = JSON.parse(readFileSync(file, 'utf8'))
  const now = JSON.parse(JSON.stringify(await formatted(fromSource.reference)))
  // If not, run `bun run docs:type-gen`.
  expect(written).toEqual(now)
})

test("a default is the menu's own, where that differs from the engine's", () => {
  const row = (page: string, part: string, prop: string) =>
    referencePage(page)
      ?.sections.find(({ name }) => name === part)
      ?.lists.flatMap(({ rows }) => rows)
      .find(({ name }) => name === prop)
  const defaultOf = (...of: Parameters<typeof row>) => row(...of)?.default
  expect(defaultOf('command-menu', 'Subpage', 'closeRootOnEsc')).toBe('true')
  expect(defaultOf('dropdown-menu', 'Subpage', 'closeRootOnEsc')).toBe('false')
  expect(defaultOf('command-menu', 'Input', 'backspaceGoesBack')).toBe('true')
  expect(defaultOf('combobox', 'Positioner', 'sideOffset')).toBe('4')
  expect(defaultOf('context-menu', 'Positioner', 'align')).toBe("'start'")
  const { description } = row('command-menu', 'Subpage', 'closeRootOnEsc') ?? {}
  expect(description).toMatch(/When false, Escape/)
})

test('no type has the path of a file in it', () => {
  expect(readFileSync(file, 'utf8')).not.toMatch(/import\(|\/packages\//)
})

describe.each(entries.map(({ name }) => name))('%s', (name) => {
  const page = referencePage(name)
  if (!page) throw new Error(`No page for ${name}`)
  const { sections, namespace } = page
  const parts = sections.filter(({ part }) => part)
  const listed = new Set([
    ...placesOn(page).keys(),
    ...parts.map((part) => `${namespace}.${part.name}`),
    ...parts.map((part) => part.name),
    // One hook or function to a section, in `filters`.
    ...sections.map((section) => section.name),
  ])

  test('has everything the import has when it runs', () => {
    const names = (modules[name] ?? []).flatMap((module) =>
      Object.entries(module).flatMap(([key, value]) =>
        key === namespace
          ? Object.keys(value).map((member) => `${key}.${member}`)
          : [key],
      ),
    )
    expect(names.length).toBeGreaterThan(0)
    expect(names.filter((one) => !listed.has(one))).toEqual([])
  })

  test('has every type the import exports', () => {
    const names = fromSource.names[name] ?? []
    expect(names.length).toBeGreaterThan(0)
    expect(names.filter((one) => !listed.has(one))).toEqual([])
  })

  test('says something about every part, and leaves no table empty', () => {
    expect(
      parts.filter(({ lists }) => lists.length === 0).map(({ name }) => name),
    ).toEqual(bare[name] ?? [])
    for (const { lists } of sections)
      for (const { rows } of lists) expect(rows).not.toEqual([])
    for (const { name, part, lists } of parts) {
      const has = (title: List['title']) =>
        lists.some((list) => list.title === title)
      const titles = lists.map(({ title }) => title)
      for (const one of part?.exports ?? []) {
        if (/DataAttributes$/.test(one))
          expect(titles, `${name}: ${one}`).toContain('Data attributes')
        if (/CssVars$/.test(one))
          expect(titles, `${name}: ${one}`).toContain('CSS variables')
      }
      // An attribute follows the state, so one without the other is a hole.
      if (has('State') && !unlisted.has(`${namespace}.${name}`))
        expect(titles, name).toContain('Data attributes')
    }
  })

  test('has one place for everything, by its address', async () => {
    const html = await rendered(
      <ReferenceBody page={page} explained={() => []} />,
    )
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
    const anchors = anchorsOf(sections)
    expect(anchors).toEqual([...new Set(anchors)])
    expect(ids.filter((id) => id && anchors.includes(id))).toEqual(
      expect.arrayContaining(anchors),
    )
    expect(ids).toHaveLength(new Set(ids).size)
  })

  test('says as much in markdown', () => {
    const markdown = referenceMarkdown(page)
    for (const { lists } of sections)
      for (const { rows } of lists)
        for (const { name } of rows) expect(markdown).toContain(name)
  })

  test('has each part in its anatomy, and the pages its types are on', () => {
    expect(parts.map(({ name }) => name).toSorted()).toEqual(
      fromSource.reference[name]?.parts.map(({ name }) => name).toSorted(),
    )
    for (const [type, at] of Object.entries(page.entry.elsewhere ?? {})) {
      const [other = '', target = ''] = at.split('#')
      const there = referencePage(other)
      expect(there && placesOn(there).has(target), `${type} at ${at}`).toBe(
        true,
      )
    }
  })
})

describe('the pages that explain something', () => {
  const guide = { title: 'Search', url: '/docs/menus/search' }
  const explained = explainedIn([
    {
      ...guide,
      menus: ['dropdown-menu', 'select'],
      covers: [
        'Item.keywords',
        'Item',
        'DropdownMenu.Item',
        'createQueryLoader',
        'actions.batch',
      ],
    },
    { title: 'Kbd', url: '/docs/kbd', menus: [], covers: ['Kbd.Root'] },
  ])

  test('are at the parts and props of the menus they are about, and at functions', () => {
    for (const [page, anchor] of [
      ['dropdown-menu', 'item.keywords'],
      ['dropdown-menu', 'item'],
      ['select', 'item.keywords'],
      ['loaders', 'createQueryLoader'],
      ['filters', 'actions.batch'],
    ] as const)
      expect(explained(page, anchor), anchor).toMatchObject([guide])
    expect(explained('combobox', 'item.keywords')).toEqual([])
    expect(explained('kbd', 'root')).toMatchObject([{ title: 'Kbd' }])
  })

  test('are linked from there', async () => {
    const page = referencePage('dropdown-menu')
    if (!page) throw new Error('No page')
    const html = await rendered(
      <ReferenceBody
        page={page}
        explained={(anchor) => explained('dropdown-menu', anchor)}
      />,
    )
    expect(html.match(/Explained in/g)).toHaveLength(2)
    expect(html).toContain('href="/docs/menus/search"')
  })
})

test('a part or prop names the other menus that have it, at the same place', () => {
  const page = referencePage('command-menu')
  if (!page) throw new Error('No page')
  expect(alsoIn(page, 'loading')).toEqual([
    { title: 'Dropdown Menu', url: '/docs/reference/dropdown-menu#loading' },
    {
      title: 'Suggestion Menu',
      url: '/docs/reference/suggestion-menu#loading',
    },
  ])
  expect(alsoIn(page, 'item.keywords').map(({ title }) => title)).toContain(
    'Select',
  )
})
