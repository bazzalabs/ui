// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import { expectTypeOf } from 'vitest'
import type { Select } from '../index.js'

// A handler on the positioner can call `event.preventBaseUIHandler()`: its
// event types it, as Base UI's popover positioner did (canary.18) and the
// shared positioner does: lost at UI-787, restored at UI-801
type HandlerEvent<Handler> =
  NonNullable<Handler> extends (event: infer Event) => unknown ? Event : never
expectTypeOf<
  HandlerEvent<Select.Positioner.Props['onPointerDown']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<HandlerEvent<Select.Positioner.Props['onClick']>>().toHaveProperty(
  'preventBaseUIHandler',
)
