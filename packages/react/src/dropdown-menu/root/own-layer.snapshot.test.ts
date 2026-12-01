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
    '5843062d2f27219de641c63ff8c195b179d58c8f3ce9572d319bbe59c3805d6d',
  )
})
