import { beforeAll, expect, test } from 'vitest'
import {
  type Entry,
  excerpt,
  type Index,
  marked,
  prepare,
  search,
  wordsIn,
} from '../lib/search'
import { searchIndex } from '../lib/search-index'

let entries: Entry[]
let index: Index
beforeAll(async () => {
  entries = await searchIndex()
  index = prepare(entries)
})

test('each thing to find is there once', () => {
  const values = entries.map(({ url, title }) => `${url} ${title}`)
  expect(values.filter((value, at) => values.indexOf(value) !== at)).toEqual([])
})

test.each([
  ['popup width', 'Set the width and height'],
  ['submenu', 'Submenu'],
  ['loading items', 'Loading items'],
  ['rtl', 'Right to left'],
  ['search from my server', 'Search on your server'],
  ['filters languages', 'Languages'],
])('“%s” finds “%s” first', (query, title) => {
  expect(search(index, query)[0]?.title).toBe(title)
})

test.each([
  ['DropdownMenu', '/docs/dropdown-menu'],
  ['theme', '/docs/menus/styling'],
])('“%s” finds %s first', (query, url) => {
  expect(search(index, query)[0]?.url.split('#')[0]).toBe(url)
})

test.each([
  '@bazza-ui',
  'bun add @bazza-ui/react',
  'constructor',
  '(',
  '\\',
])('“%s” is safe to look for', (query) => {
  for (const entry of search(index, query)) excerpt(entry, wordsIn(query))
})

test('“theme” marks “theming”, and leaves “them” alone', () => {
  const words = wordsIn('theme')
  expect(marked('Style them', words)).toHaveLength(1)
  expect(marked('Theming', words)[0]).toEqual({ text: 'Them', isMatch: true })
})

test('a part comes first by its name in code', () => {
  expect(search(index, 'DropdownMenu.Item')[0]).toMatchObject({
    kind: 'code',
    title: 'DropdownMenu.Item',
  })
})

test('it finds nothing without a word to look for, or for one nobody uses', () => {
  expect(search(index, '  ')).toEqual([])
  expect(search(index, 'xyzzy')).toEqual([])
})

test('an excerpt has the word it was found by', () => {
  const entry: Entry = {
    kind: 'section',
    title: 'Menus',
    url: '/',
    in: [],
    text: `${'Some words first. '.repeat(20)}Then a hotkey opens it.`,
  }
  expect(excerpt(entry, ['hotkey'])).toContain('hotkey')
})
