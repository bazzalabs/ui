// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { LookSwitch } from '../components/look-switch'
import { applyLook } from '../lib/look-script'

const at = vi.hoisted(() => ({ search: '' }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(at.search),
}))

/** Opens a page: its script runs before the page shows. */
const open = (search = '') => {
  at.search = search
  history.replaceState(null, '', `/docs/dropdown-menu${search}`)
  // biome-ignore lint/security/noGlobalEval: it's in the page's HTML
  window.eval(applyLook)
}
const shown = () => document.documentElement.dataset.styles
const chosen = () => screen.getByRole('radio', { checked: true }).textContent

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.styles
})

test('the switch is on Styled until a reader chooses, and keeps what they chose', () => {
  open()
  expect(shown()).toBe('styled')
  render(<LookSwitch />)
  fireEvent.click(screen.getByRole('radio', { name: 'Unstyled' }))
  expect(shown()).toBe('unstyled')
  cleanup()
  open()
  expect(shown()).toBe('unstyled')
  render(<LookSwitch />)
  expect(chosen()).toBe('Unstyled')
})

test('the switch follows a link that says which, and takes it out of the address', () => {
  open('?styles=unstyled')
  expect(shown()).toBe('unstyled')
  render(<LookSwitch />)
  expect(chosen()).toBe('Unstyled')
  expect(location.search).toBe('')
})

test('the switch turns with the one on another open page', () => {
  open()
  render(<LookSwitch />)
  localStorage.setItem('styles', 'unstyled')
  fireEvent(window, new StorageEvent('storage', { key: 'styles' }))
  expect(chosen()).toBe('Unstyled')
  expect(shown()).toBe('unstyled')
})

test('the switch ignores anything else in an address or in storage', () => {
  localStorage.setItem('styles', 'loud')
  open('?styles=blue')
  render(<LookSwitch />)
  expect(chosen()).toBe('Styled')
  expect(shown()).toBe('styled')
})
