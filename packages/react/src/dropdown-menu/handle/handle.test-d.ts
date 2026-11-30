// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import type { Popover } from '@base-ui/react/popover'
import { expectTypeOf } from 'vitest'
import type { DropdownMenuRoot } from '../root/root.js'
import type { DropdownMenuTrigger } from '../trigger/trigger.js'
import type { createDropdownMenuHandle, DropdownMenuHandle } from './handle.js'

// The payload's type flows from the handle, as from Base UI's
// `Popover.createHandle<Payload>()`
type Payload = { id: number }
declare const create: typeof createDropdownMenuHandle<Payload>
declare const trigger: typeof DropdownMenuTrigger
declare const root: typeof DropdownMenuRoot

export function checks() {
  const handle = create()
  expectTypeOf(handle).toEqualTypeOf<DropdownMenuHandle<Payload>>()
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
  // Children as parts, too
  root({ handle, children: null })
}

// Only `DropdownMenu.createHandle()` makes one: not Base UI's popover
// handle, nor an object with the same methods
declare const popoverHandle: ReturnType<typeof Popover.createHandle<Payload>>
declare const lookalike: {
  open(triggerId: string): void
  close(): void
  readonly isOpen: boolean
}

export function nominal() {
  // @ts-expect-error: Base UI's popover handle isn't a dropdown menu's
  root({ handle: popoverHandle, children: null })
  // @ts-expect-error: Base UI's popover handle isn't a dropdown menu's
  trigger({ handle: popoverHandle })
  // @ts-expect-error: the same methods don't make one
  root({ handle: lookalike, children: null })
}
