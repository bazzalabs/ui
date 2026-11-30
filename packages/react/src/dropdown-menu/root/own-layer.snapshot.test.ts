// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// `own-layer.browser.test.tsx`'s snapshot is today's DropdownMenu on Base
// UI's popover, recorded before UI-785 switches it onto our own layer: the
// pin the switched DropdownMenu must match. It can't be recorded again once
// the switch removes today's DropdownMenu, so it's never updated with `-u`.
it('keeps the snapshot of today’s DropdownMenu as it was recorded', () => {
  const snapshot = readFileSync(
    new URL('./__snapshots__/own-layer.browser.test.tsx.snap', import.meta.url),
  )
  expect(createHash('sha256').update(snapshot).digest('hex')).toBe(
    'a5f7c3a32c19acccfac9e398530b5c681e0267e4fc8e4cd62e15f383932f51ff',
  )
})
