// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import { expectTypeOf } from 'vitest'
import type { Combobox } from '../index.js'

// Combobox's positioner state leaves out one field of the shared part's
// (`Omit`) and keeps the rest typed (UI-798: an index signature on the shared
// state turned them all `unknown`)
expectTypeOf<Combobox.Positioner.State['open']>().toEqualTypeOf<boolean>()

// A handler on the positioner can call `event.preventBaseUIHandler()`: its
// event types it, as Base UI's popover positioner did (canary.18) and the
// shared positioner does: lost at UI-791, restored at UI-801
type HandlerEvent<Handler> =
  NonNullable<Handler> extends (event: infer Event) => unknown ? Event : never
expectTypeOf<
  HandlerEvent<Combobox.Positioner.Props['onPointerDown']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<
  HandlerEvent<Combobox.Positioner.Props['onClick']>
>().toHaveProperty('preventBaseUIHandler')
