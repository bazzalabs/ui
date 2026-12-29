// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { prose } from '../components/prose'
import { Shell } from '../components/shell'

vi.mock('next/navigation', () => ({ usePathname: () => '/docs/select' }))

beforeEach(() => {
  // jsdom has none.
  vi.stubGlobal('matchMedia', () => new EventTarget())
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const sections = [
  {
    title: 'Basics',
    pages: [
      {
        name: 'introduction',
        url: '/docs/introduction',
        title: 'Introduction',
      },
      { name: 'select', url: '/docs/select', title: 'Select' },
    ],
  },
]

test('the sidebar marks the open page', () => {
  render(
    <Shell sections={sections} content="content">
      Page
    </Shell>,
  )
  const current = (name: string) =>
    screen.getByRole('link', { name }).getAttribute('aria-current')
  expect(current('Select')).toBe('page')
  expect(current('Introduction')).toBeNull()
})

test("the phone's menu keeps the page behind it out of reach, and Escape closes it", () => {
  render(
    <Shell sections={sections} content="content">
      Page
    </Shell>,
  )
  const menu = screen.getByRole('button', { name: 'Menu' })
  const main = document.getElementById('content')
  fireEvent.click(menu)
  expect(menu.getAttribute('aria-expanded')).toBe('true')
  expect(main?.hasAttribute('inert')).toBe(true)

  screen.getByRole('link', { name: 'Select' }).focus()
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
