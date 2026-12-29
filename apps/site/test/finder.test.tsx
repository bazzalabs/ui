// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { ReferenceBody } from '../components/reference-page'
import type { ReferencePage } from '../lib/reference-data'

// It renders on the server only.
vi.mock('../components/doc-comment', () => ({
  DocComment: ({ children }: { children: string }) => children,
}))

// What jsdom doesn't have. Nothing here is laid out, so nothing scrolls.
beforeAll(() => {
  Element.prototype.scrollIntoView = () => {}
  Element.prototype.checkVisibility = function checkVisibility(this: Element) {
    for (let at: Element | null = this; at; at = at.parentElement)
      if (getComputedStyle(at).display === 'none') return false
    return true
  }
})

const rows = (...names: string[]) =>
  names.map((name) => ({ name, type: 'string', description: 'What it does.' }))
const entry = {
  parts: [
    {
      name: 'Root',
      part: { shared: ['className'], native: true, exports: [] },
      lists: [
        {
          title: 'Props' as const,
          rows: rows('platforms', 'platform', 'keys'),
        },
        { title: 'State' as const, rows: rows('platform') },
      ],
    },
    {
      name: 'Key',
      part: { shared: [], native: true, exports: [] },
      lists: [
        { title: 'Props' as const, rows: [{ name: 'label', type: 'string' }] },
      ],
    },
  ],
  rest: [],
}
const page: ReferencePage = {
  name: 'kbd',
  title: 'Kbd',
  summary: 'Every part.',
  imports: ['kbd'],
  namespace: 'Kbd',
  tree: [{ name: 'Root', inside: [{ name: 'Key', inside: [] }] }],
  sections: entry.parts,
  entry,
}

const open = (hash = '') => {
  history.replaceState(null, '', `/docs/reference/kbd${hash}`)
  render(<ReferenceBody page={page} explained={() => []} />)
}
const field = () =>
  screen.getByRole<HTMLInputElement>('searchbox', {
    name: 'Find a part or prop',
  })
const search = (value: string) =>
  fireEvent.change(field(), { target: { value } })
const at = (id: string) => {
  const place = document.getElementById(id)
  if (!place) throw new Error(`Nothing at ${id}`)
  return place
}
const isOpen = (id: string) =>
  at(id).querySelector('[aria-expanded="true"]') !== null

beforeEach(() => open())
afterEach(cleanup)

test('the search leaves the parts and rows that have the words, however code writes them', () => {
  for (const words of ['keys', 'Kbd.Root.keys', 'root key']) {
    search(words)
    expect(at('root.keys').checkVisibility(), words).toBe(true)
    expect(at('root.platform').checkVisibility(), words).toBe(false)
    expect(at('key').checkVisibility(), words).toBe(false)
  }
  expect(screen.getByRole('status').textContent).toBe('1 found')
  search('nowhere')
  expect(screen.getByRole('status').textContent).toBe('Nothing')
  fireEvent.keyDown(field(), { key: 'Escape' })
  expect(field().value).toBe('')
  expect(at('key.label').checkVisibility()).toBe(true)
})

test('the search is there at /, and Enter goes to the row you typed and opens it', () => {
  fireEvent.keyDown(document.body, { key: '/' })
  expect(document.activeElement).toBe(field())
  search('platform')
  fireEvent.keyDown(field(), { key: 'Enter' })
  expect(at('root.platform').contains(document.activeElement)).toBe(true)
  expect(isOpen('root.platform')).toBe(true)
  expect(location.hash).toBe('#root.platform')
  // One with nothing to open.
  search('label')
  fireEvent.keyDown(field(), { key: 'Enter' })
  expect(at('key.label').contains(document.activeElement)).toBe(true)
})

test('an address opens its row, also one the search has hidden', () => {
  cleanup()
  open('#root.platforms')
  expect(isOpen('root.platforms')).toBe(true)
  expect(isOpen('root.keys')).toBe(false)
  search('label')
  location.hash = '#root.keys'
  fireEvent(window, new HashChangeEvent('hashchange'))
  expect(field().value).toBe('')
  expect(isOpen('root.keys')).toBe(true)
})
