import '@testing-library/jest-dom/vitest'
import * as matchers from '@testing-library/jest-dom/matchers'
import { cleanup } from '@testing-library/react'
import { afterEach, expect, vi } from 'vitest'

// Extend vitest's expect with jest-dom matchers
expect.extend(matchers)

// Cleanup after each test
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

// Mock requestAnimationFrame for jsdom
if (typeof window !== 'undefined') {
  window.requestAnimationFrame = (callback) => {
    return setTimeout(() => callback(Date.now()), 0) as unknown as number
  }
  window.cancelAnimationFrame = (id) => {
    clearTimeout(id)
  }
}

// jsdom's `focus()` ignores its options: read `preventScroll`, as browsers
// do, so focus returned after an outside press returns as in a browser
// (our popup layer, as Base UI's focus manager, checks the option is read)
if (typeof HTMLElement !== 'undefined') {
  const focus = HTMLElement.prototype.focus
  HTMLElement.prototype.focus = function (options?: FocusOptions) {
    void options?.preventScroll
    return focus.call(this, options)
  }
}

// Suppress specific React warnings in tests
const originalError = console.error
console.error = (...args: unknown[]) => {
  if (
    typeof args[0] === 'string' &&
    (args[0].includes('Warning: ReactDOM.render is no longer supported') ||
      args[0].includes('Warning: An update to'))
  ) {
    return
  }
  originalError.call(console, ...args)
}
