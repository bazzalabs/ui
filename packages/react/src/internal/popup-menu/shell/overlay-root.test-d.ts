// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import type * as React from 'react'
import { expectTypeOf } from 'vitest'
import { LAYER_ANCHORED, LAYER_POPOVER } from './layer-kinds.js'
import type { OverlayRootOwnProps } from './overlay-root.js'
import type {
  OverlayKind,
  OverlayRootProps,
  OverlayShellProps,
} from './overlay-shell.js'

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

// The props the shell hands its kind's root, but those only Base UI's
// popover root takes (decision 1, Kian's), its `actionsRef` (`unknown`
// there) and its `onOpenChange` (Base UI's details, `never` there): our
// root takes them as they are, so a member moves kinds keeping its props
type Shared = Omit<
  OverlayRootProps,
  | 'handle'
  | 'triggerId'
  | 'defaultTriggerId'
  | 'children'
  | 'actionsRef'
  | 'onOpenChange'
>
expectTypeOf<Shared>().toExtend<OverlayRootOwnProps>()
