// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import type * as React from 'react'
import { expectTypeOf } from 'vitest'
import type { PopupMenuSubmenuRootProps } from './submenu-root.js'

// A submenu takes its own props, as Base UI's `Menu.SubmenuRoot` does: none
// of a detached trigger's (`handle`, `triggerId`, `defaultTriggerId`, or a
// function of its payload as `children`), and no `modal` (it follows its
// root's). UI-798 took them with Base UI's popover root's props: the
// submenu never handed them on but to its popup layer, where they opened it
// from elsewhere, unplaced, or modal on its own. DropdownMenu's and
// ContextMenu's submenu props are these.
expectTypeOf<PopupMenuSubmenuRootProps>().not.toHaveProperty('handle')
expectTypeOf<PopupMenuSubmenuRootProps>().not.toHaveProperty('modal')
expectTypeOf<PopupMenuSubmenuRootProps>().not.toHaveProperty('triggerId')
expectTypeOf<PopupMenuSubmenuRootProps>().not.toHaveProperty('defaultTriggerId')
expectTypeOf<
  PopupMenuSubmenuRootProps['children']
>().toEqualTypeOf<React.ReactNode>()

export function checks(submenu: (props: PopupMenuSubmenuRootProps) => null) {
  submenu({
    // @ts-expect-error: a submenu has no handle
    handle: {},
    children: null,
  })
  // @ts-expect-error: nor is it modal on its own
  submenu({ modal: true, children: null })
  // @ts-expect-error: nor is its content a function of a payload
  submenu({ children: () => null })
}
