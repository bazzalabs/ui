// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// `own-layer.browser.test.tsx`'s snapshot is today's ContextMenu on Base
// UI's popover, recorded before UI-784 switched it onto our own layer: the
// pin the switched ContextMenu must match. It can't be recorded again (the
// ContextMenu it records is gone), so it's never updated with `-u`.
it('keeps the snapshot of today’s ContextMenu as it was recorded', () => {
  const snapshot = readFileSync(
    new URL('./__snapshots__/own-layer.browser.test.tsx.snap', import.meta.url),
  )
  expect(createHash('sha256').update(snapshot).digest('hex')).toBe(
    '57287e3be493f71903c51f5023ece69c08190351bcdacde3c98d42144dc52852',
  )
})
