// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import { expectTypeOf } from 'vitest'
import type { Select } from '../index.js'

// Select's popup and positioner states leave out one field of the shared
// part's (`Omit`) and keep the rest typed (UI-798: an index signature on the
// shared state turned them all `unknown`)
expectTypeOf<Select.Popup.State['open']>().toEqualTypeOf<boolean>()
expectTypeOf<Select.Popup.State['isSubmenu']>().toEqualTypeOf<boolean>()
expectTypeOf<Select.Positioner.State['open']>().toEqualTypeOf<boolean>()
