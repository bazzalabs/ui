// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import type * as React from 'react'
import { expectTypeOf } from 'vitest'
import { LAYER_POPOVER, type OverlayRootOwnProps } from './overlay-root.js'
import type { OverlayRootProps } from './overlay-shell.js'

// The props the shell hands its kind's root, but those only Base UI's
// popover root takes (decision 1, Kian's), its `actionsRef` (`unknown`
// there) and its `onOpenChange` (Base UI's details, `never` there): our
// root takes them as they are.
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
expectTypeOf(LAYER_POPOVER.Root).toEqualTypeOf<
  React.ComponentType<OverlayRootOwnProps>
>()

// Until UI-774 retypes the shell's `OverlayKind` with the root's own props,
// the rest doesn't fit: this fails to compile once it does, to drop it
declare const fromShell: OverlayRootProps
// @ts-expect-error: the shell's root props are Base UI's popover root's
export const taken: OverlayRootOwnProps = fromShell
