// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import { expectTypeOf } from 'vitest'
import type { Select } from '../index.js'

// A handler on the trigger can call `event.preventBaseUIHandler()` to skip
// the trigger's own (its press-close and its toggle are skippable), as on every other part: its event types it
// (UI-801)
type HandlerEvent<Handler> =
  NonNullable<Handler> extends (event: infer Event) => unknown ? Event : never
expectTypeOf<
  HandlerEvent<Select.Trigger.Props['onPointerDown']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<HandlerEvent<Select.Trigger.Props['onClick']>>().toHaveProperty(
  'preventBaseUIHandler',
)
