// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import { expectTypeOf } from 'vitest'
import type { ContextMenu } from '../index.js'

// A handler on the trigger can call `event.preventBaseUIHandler()` to skip
// the trigger's own (its `contextmenu` and `touchstart` open are skippable), as on every other part: its event types it
// (UI-801)
type HandlerEvent<Handler> =
  NonNullable<Handler> extends (event: infer Event) => unknown ? Event : never
expectTypeOf<
  HandlerEvent<ContextMenu.Trigger.Props['onContextMenu']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<
  HandlerEvent<ContextMenu.Trigger.Props['onTouchStart']>
>().toHaveProperty('preventBaseUIHandler')
