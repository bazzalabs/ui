// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Search } from '../components/search'
import type { Entry } from '../lib/search'

afterEach(() => vi.unstubAllGlobals())

const entries: Entry[] = [
  {
    kind: 'page',
    title: 'Dropdown Menu',
    url: '/docs/dropdown-menu',
    in: ['Menus'],
    text: 'Its popup opens under a button.',
  },
  {
    kind: 'section',
    title: 'Set the width and height',
    url: '/docs/menus/styling#set-the-width-and-height',
    in: ['Menus', 'Styling'],
    text: 'How wide a popup is.',
  },
]

test('typing highlights the best one, and a failed load says so', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Element.prototype.scrollIntoView ??= () => {}
  const answer = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockImplementation(async () => Response.json(entries))
  vi.stubGlobal('fetch', answer)
  render(<Search />)
  const button = screen.getByRole('button', { name: 'Search the docs' })
  fireEvent.click(button)
  expect(await screen.findByText(/didn’t load/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  fireEvent.click(button)
  const field = await screen.findByPlaceholderText('Search the docs')
  await screen.findByText('Dropdown Menu')
  fireEvent.change(field, { target: { value: 'popup width' } })
  await vi.waitFor(() =>
    expect(
      document.querySelector('.search-item[data-highlighted]')?.textContent,
    ).toContain('Set the width and height'),
  )
})
