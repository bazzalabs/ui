// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import type * as React from 'react'
import { expectTypeOf } from 'vitest'
import { LAYER_ANCHORED } from './layer-kinds.js'
import { LAYER_POPOVER } from './layer-kinds-hover.js'
import type { OverlayRootOwnProps } from './overlay-root.js'
import type { OverlayKind, OverlayShellProps } from './overlay-shell.js'

// Our root's kinds are the shell's kinds, typed with our root's own props
// (UI-774): the shell takes them, and hands their root its own props
expectTypeOf(LAYER_POPOVER).toEqualTypeOf<OverlayKind<OverlayRootOwnProps>>()
expectTypeOf(LAYER_ANCHORED).toEqualTypeOf<OverlayKind<OverlayRootOwnProps>>()
expectTypeOf(LAYER_POPOVER.Root).toEqualTypeOf<
  React.ComponentType<OverlayRootOwnProps>
>()
expectTypeOf<OverlayShellProps<OverlayRootOwnProps>['kind']>().toEqualTypeOf<
  OverlayKind<OverlayRootOwnProps>
>()
