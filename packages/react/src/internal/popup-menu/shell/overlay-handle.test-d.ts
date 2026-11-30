// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import { expectTypeOf } from 'vitest'
import type { createOverlayHandle, OverlayHandle } from './overlay-handle.js'
import type { OverlayRoot } from './overlay-root.js'
import type { OverlayTrigger } from './overlay-trigger.js'

// The payload's type flows from the handle, as from Base UI's
// `Popover.createHandle<Payload>()`
type Payload = { id: number }
declare const create: typeof createOverlayHandle<Payload>
declare const trigger: typeof OverlayTrigger
declare const root: typeof OverlayRoot

export function checks() {
  const handle = create()
  expectTypeOf(handle).toEqualTypeOf<OverlayHandle<Payload>>()
  trigger({ handle, payload: { id: 1 } })
  // @ts-expect-error: not the handle's payload
  trigger({ handle, payload: 'one' })
  // No handle: any payload
  trigger({ payload: 'one' })
  root({
    handle,
    children: ({ payload }) => {
      expectTypeOf(payload).toEqualTypeOf<Payload | undefined>()
      return null
    },
  })
}
