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
    '1ea59a9af84f3fc604566b9a02e249c7f24a3c5ab7458f48a4094978afe10abc',
  )
})
