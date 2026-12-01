// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import type { Dialog } from '@base-ui/react/dialog'
import { expectTypeOf } from 'vitest'
import type { CommandMenu } from './index.js'

// CommandMenu's parts on our own dialog layer (UI-801) keep every prop name
// they took on Base UI's dialog, but the trigger's `handle` and `payload`
// (UI-700 decision 4: no detached triggers)
expectTypeOf<
  Exclude<keyof Dialog.Trigger.Props, 'handle' | 'payload'>
>().toExtend<keyof CommandMenu.Trigger.Props>()
expectTypeOf<
  Extract<keyof CommandMenu.Trigger.Props, 'handle' | 'payload'>
>().toEqualTypeOf<never>()
expectTypeOf<keyof Dialog.Portal.Props>().toExtend<
  keyof CommandMenu.Portal.Props
>()
expectTypeOf<keyof Dialog.Backdrop.Props>().toExtend<
  keyof CommandMenu.Backdrop.Props
>()
expectTypeOf<keyof Dialog.Popup.Props>().toExtend<
  keyof CommandMenu.Popup.Props
>()

// Every value Base UI's dialog parts took, each part still takes (the
// focus props' callbacks, `container`, `forceRender`, the event handlers'
// `preventBaseUIHandler()`), but a `className`, `render` or `style`
// function, whose state is ours, and the trigger's `handle` and `payload`
type BaseUIValues<Props> = Omit<Props, 'className' | 'render' | 'style'>
expectTypeOf<
  Omit<BaseUIValues<Dialog.Trigger.Props>, 'handle' | 'payload'>
>().toExtend<CommandMenu.Trigger.Props>()
expectTypeOf<
  BaseUIValues<Dialog.Portal.Props>
>().toExtend<CommandMenu.Portal.Props>()
expectTypeOf<
  BaseUIValues<Dialog.Backdrop.Props>
>().toExtend<CommandMenu.Backdrop.Props>()
expectTypeOf<
  BaseUIValues<Dialog.Popup.Props>
>().toExtend<CommandMenu.Popup.Props>()

// An event handler's event has `preventBaseUIHandler()`, as Base UI's
// parts type it, so an inline handler can call it (the bivariant handler
// types let the checks above pass without it)
type HandlerEvent<Handler> =
  NonNullable<Handler> extends (event: infer Event) => unknown ? Event : never
expectTypeOf<
  HandlerEvent<CommandMenu.Trigger.Props['onClick']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<
  HandlerEvent<CommandMenu.Portal.Props['onClick']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<
  HandlerEvent<CommandMenu.Backdrop.Props['onPointerDown']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<
  HandlerEvent<CommandMenu.Popup.Props['onKeyDown']>
>().toHaveProperty('preventBaseUIHandler')

// Its popup's state, for a `className` or `render` function: Base UI's
// dialog popup's fields, and its subpages'. Its `transitionStatus` is never
// `'idle'`, as no menu's is (UI-798), and its type no longer lists it
expectTypeOf<CommandMenu.Popup.State>().toEqualTypeOf<{
  open: boolean
  nested: boolean
  transitionStatus: 'starting' | 'ending' | undefined
  nestedDialogOpen: boolean
  hasOpenSubpage: boolean
  subpageId: string | null
}>()
expectTypeOf<
  Exclude<keyof CommandMenu.Popup.State, 'hasOpenSubpage' | 'subpageId'>
>().toEqualTypeOf<keyof Dialog.Popup.State>()

// Its root takes `'trap-focus'` too, as our dialog does (Base UI's dialog
// took it, its type didn't)
expectTypeOf<CommandMenu.Root.Props['modal']>().toEqualTypeOf<
  boolean | 'trap-focus' | undefined
>()
