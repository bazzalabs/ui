// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import { expectTypeOf } from 'vitest'
import type { Combobox } from '../index.js'

// Combobox's positioner state leaves out one field of the shared part's
// (`Omit`) and keeps the rest typed (UI-798: an index signature on the shared
// state turned them all `unknown`)
expectTypeOf<Combobox.Positioner.State['open']>().toEqualTypeOf<boolean>()
