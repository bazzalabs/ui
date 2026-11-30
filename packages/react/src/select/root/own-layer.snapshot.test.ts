// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// `own-layer.browser.test.tsx`'s snapshot is today's Select on Base UI's
// popover, recorded before UI-787 switches it onto our own layer: the pin
// the switched Select must match. It can't be recorded again once the
// switch removes today's Select, so it's never updated with `-u`.
it('keeps the snapshot of today’s Select as it was recorded', () => {
  const snapshot = readFileSync(
    new URL('./__snapshots__/own-layer.browser.test.tsx.snap', import.meta.url),
  )
  expect(createHash('sha256').update(snapshot).digest('hex')).toBe(
    '42b91b789c1f329aab295c85b7ab55557550322024c6ee3e092b745d5ab8d1d0',
  )
})
