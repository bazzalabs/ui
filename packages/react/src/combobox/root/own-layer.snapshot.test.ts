// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// `own-layer.browser.test.tsx`'s snapshot is today's Combobox on Base UI's
// popover, recorded before UI-791 switches it onto our own layer: the pin
// the switched Combobox must match. It can't be recorded again once the
// switch removes today's Combobox, so it's never updated with `-u`.
it('keeps the snapshot of today’s Combobox as it was recorded', () => {
  const snapshot = readFileSync(
    new URL('./__snapshots__/own-layer.browser.test.tsx.snap', import.meta.url),
  )
  expect(createHash('sha256').update(snapshot).digest('hex')).toBe(
    '159f9e1c735e6299eaa761fb57cb3425f6b1d49ea3a9122b5cf57a8c4633942f',
  )
})
