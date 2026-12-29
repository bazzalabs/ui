// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { prose } from '../components/prose'
import { Shell, type SidebarPage } from '../components/shell'

const at = vi.hoisted(() => ({ pathname: '' }))
vi.mock('next/navigation', () => ({ usePathname: () => at.pathname }))

beforeEach(() => {
  at.pathname = '/docs/select'
  // jsdom has none.
  vi.stubGlobal('matchMedia', () => new EventTarget())
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const page = (name: string, title: string, more?: Partial<SidebarPage>) => ({
  name,
  title,
  urls: [`/docs/${name}`],
  isPrivate: false,
  under: [],
  ...more,
})

const sections = [
  {
    title: 'Basics',
    pages: [page('introduction', 'Introduction'), page('select', 'Select')],
    links: [{ title: 'Changelog', url: '/changelog/latest' }],
  },
  {
    title: 'Menus',
    pages: [
      page('menu', 'Menu', {
        urls: ['/docs/components/menu', '/docs/primitives/menu'],
        isPrivate: true,
        under: [
          page('menu/api-reference', 'API Reference', {
            urls: ['/docs/primitives/menu/api-reference'],
          }),
        ],
      }),
      page('dialog', 'Dialog', {
        urls: ['/docs/components/dialog', '/docs/primitives/dialog'],
      }),
    ],
    links: [],
  },
]

const shell = () => (
  <Shell sections={sections} content="content">
    Page
  </Shell>
)

const link = (name: string) => screen.getByRole('link', { name })

test('the sidebar marks the open page', () => {
  render(shell())
  expect(link('Select').getAttribute('aria-current')).toBe('page')
  expect(link('Introduction').getAttribute('aria-current')).toBeNull()
})

test('the sidebar marks the changelog on every entry', () => {
  at.pathname = '/changelog/2025-05-05-v0.2'
  render(shell())
  expect(link('Changelog').getAttribute('aria-current')).toBe('page')
})

test("a menu's API reference shows only in that menu", () => {
  const { rerender } = render(shell())
  const reference = () => screen.queryByRole('link', { name: 'API Reference' })
  expect(reference()).toBeNull()
  for (const pathname of [
    '/docs/components/menu',
    '/docs/primitives/menu/api-reference',
  ]) {
    at.pathname = pathname
    rerender(shell())
    expect(reference()).not.toBeNull()
  }
})

test('a link in the sidebar stays in the tier the reader is in', () => {
  at.pathname = '/docs/primitives/dialog'
  render(shell())
  expect(link('Menu (private)').getAttribute('href')).toBe(
    '/docs/primitives/menu',
  )
  expect(link('Dialog').getAttribute('aria-current')).toBe('page')
})

test("the phone's menu keeps the page behind it out of reach, and Escape closes it", () => {
  render(shell())
  const menu = screen.getByRole('button', { name: 'Menu' })
  const main = document.getElementById('content')
  fireEvent.click(menu)
  expect(menu.getAttribute('aria-expanded')).toBe('true')
  expect(main?.hasAttribute('inert')).toBe(true)

  link('Select').focus()
  fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' })
  expect(menu.getAttribute('aria-expanded')).toBe('false')
  expect(main?.hasAttribute('inert')).toBe(false)
  expect(document.activeElement).toBe(menu)
})

test('a paragraph that opens with a whole sentence in bold is a warning', () => {
  const { p: P, strong: Strong } = prose
  render(
    <>
      <P>
        <Strong>This deletes the row.</Strong> Ask first.
      </P>
      <P>
        <Strong>Rows</Strong> hold data.
      </P>
    </>,
  )
  const isWarning = (text: string) =>
    screen.getByText(text).parentElement?.classList.contains('md-warning')
  expect(isWarning('This deletes the row.')).toBe(true)
  expect(isWarning('Rows')).toBe(false)
})

test('a quote that opens with a kind is a callout, without the kind in its text', () => {
  const { blockquote: Quote, p: P } = prose
  render(
    <>
      <Quote>
        <P>[!WARNING] It deletes the row.</P>
      </Quote>
      <Quote>
        <P>Rows hold data.</P>
      </Quote>
    </>,
  )
  expect(
    screen.getByText('It deletes the row.').closest('.callout'),
  ).not.toBeNull()
  expect(screen.getByText('Rows hold data.').closest('.callout')).toBeNull()
})
