// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// `own-layer.browser.test.tsx`'s snapshot is today's SuggestionMenu on Base
// UI's popover, recorded before UI-795 switches it onto our own layer: the
// pin the switched SuggestionMenu must match. It can't be recorded again
// once the switch removes today's SuggestionMenu, so it's never updated
// with `-u`.
it('keeps the snapshot of today’s SuggestionMenu as it was recorded', () => {
  const snapshot = readFileSync(
    new URL('./__snapshots__/own-layer.browser.test.tsx.snap', import.meta.url),
  )
  expect(createHash('sha256').update(snapshot).digest('hex')).toBe(
    'd33538c13fe87992724b5ad4dec67159a08bf66473154763d9f2f1cd08fc800d',
  )
})
