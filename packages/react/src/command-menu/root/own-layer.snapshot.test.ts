// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// `own-layer.browser.test.tsx`'s snapshot is today's CommandMenu on Base
// UI's dialog, recorded before UI-801 switches it onto our own layer: the
// pin the switched CommandMenu must match. It can't be recorded again once
// the switch removes today's CommandMenu, so it's never updated with `-u`.
it('keeps the snapshot of today’s CommandMenu as it was recorded', () => {
  const snapshot = readFileSync(
    new URL('./__snapshots__/own-layer.browser.test.tsx.snap', import.meta.url),
  )
  expect(createHash('sha256').update(snapshot).digest('hex')).toBe(
    '35c10b54b61c44b25f6c85af8d3903cf847fb2cdaa59a4a9f4ad46f78cc77571',
  )
})
