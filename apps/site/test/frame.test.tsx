// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { prose } from '../components/prose'
import { Shell, type SidebarGroup, type SidebarPage } from '../components/shell'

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
  url: `/docs/${name}`,
  headings: [],
  isPrivate: false,
  ...more,
})

const groups: SidebarGroup[] = [
  {
    title: 'Start here',
    pages: [page('introduction', 'Introduction'), page('select', 'Select')],
    links: [{ title: 'Changelog', url: '/changelog/latest' }],
  },
  {
    title: 'Components',
    pages: [
      page('video', 'Video', {
        groups: [
          {
            pages: [
              page('video', 'Overview'),
              page('video/captions', 'Captions', {
                isPrivate: true,
                tab: '/docs/reference/captions',
              }),
            ],
            links: [],
          },
        ],
      }),
    ],
    links: [],
  },
]

const shell = () => (
  <Shell groups={groups} content="content">
    Page
  </Shell>
)

/** A link that a reader can get to: not in the sidebar that's out of sight. */
const queryLink = (name: string) =>
  screen
    .queryAllByRole('link', { name })
    .find((link) => !link.closest('[inert]'))
const link = (name: string) => {
  const found = queryLink(name)
  if (!found) throw new Error(`There's no link ${name}`)
  return found
}

test('the sidebar marks the open page', () => {
  render(shell())
  expect(link('Select').getAttribute('aria-current')).toBe('page')
  expect(link('Introduction').getAttribute('aria-current')).toBeNull()
})

test('the open page has its headings under it, and no other page has', () => {
  const headings = [
    { title: 'Installation', url: '#installation' },
    { title: 'Anatomy', url: '#anatomy' },
  ]
  const open = [
    {
      links: [],
      pages: [
        page('select', 'Select', {
          headings,
          tab: '/docs/reference/select',
          tabHeadings: [{ title: 'ItemLabel', url: '#itemlabel' }],
        }),
        page('combobox', 'Combobox', { headings }),
      ],
    },
  ]
  const both = () => (
    <Shell groups={open} content="content">
      Page
    </Shell>
  )
  const { rerender } = render(both())
  const lineOf = (heading: string) =>
    link(heading).closest('.sidebar-pages > li')?.textContent
  expect(lineOf('Anatomy')).toContain('Select')

  at.pathname = '/docs/combobox'
  rerender(both())
  expect(lineOf('Anatomy')).toContain('Combobox')

  // Its API reference has other headings.
  at.pathname = '/docs/reference/select'
  rerender(both())
  expect(queryLink('Anatomy')).toBeUndefined()
  expect(lineOf('ItemLabel')).toContain('Select')
})

test('the sidebar marks the changelog on every entry', () => {
  at.pathname = '/changelog/2025-05-05-v0.2'
  render(shell())
  expect(link('Changelog').getAttribute('aria-current')).toBe('page')
})

test("a component's pages open its own sidebar, with a way back", () => {
  at.pathname = '/docs/video/captions'
  const { rerender } = render(shell())
  expect(link('Captions (private)').getAttribute('aria-current')).toBe('page')
  expect(queryLink('Introduction')).toBeUndefined()

  fireEvent.click(
    screen.getByRole('button', { name: 'Back from Video to all docs' }),
  )
  expect(queryLink('Captions (private)')).toBeUndefined()
  // You're still on one of its pages, and the focus is where you came from.
  expect(link('Video').getAttribute('aria-current')).toBe('true')
  expect(document.activeElement).toBe(link('Video'))

  fireEvent.click(link('Video'))
  expect(queryLink('Captions (private)')).toBeDefined()

  at.pathname = '/docs/select'
  rerender(shell())
  expect(link('Select').getAttribute('aria-current')).toBe('page')
})

test("a tab beside a page is that page's line too", () => {
  at.pathname = '/docs/reference/captions'
  render(shell())
  expect(link('Captions (private)').getAttribute('aria-current')).toBe('page')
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
