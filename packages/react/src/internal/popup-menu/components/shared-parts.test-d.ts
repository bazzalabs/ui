// Type tests: checked by `bun run type-check` (test files aren't, and this
// one isn't run by Vitest).
import type {
  Popover,
  PopoverArrowProps,
  PopoverBackdropProps,
  PopoverPopupProps,
  PopoverPortalProps,
  PopoverPositionerProps,
} from '@base-ui/react/popover'
import { expectTypeOf } from 'vitest'
import type { OverlayBackdropState } from '../shell/overlay-backdrop.js'
import type { OverlayPopupState } from '../shell/overlay-popup.js'
import type { OverlayPortalState } from '../shell/overlay-portal.js'
import type {
  OverlayArrowState,
  OverlayPlacementProps,
  OverlayPositionerState,
} from '../shell/overlay-positioner.js'
import type { OverlayTriggerState } from '../shell/overlay-trigger.js'
import type { PopupMenuArrow, PopupMenuArrowProps } from './arrow/arrow.js'
import type {
  PopupMenuBackdrop,
  PopupMenuBackdropProps,
} from './backdrop/backdrop.js'
import type { PopupMenuPopupProps, PopupMenuPopupState } from './popup/popup.js'
import type { PopupMenuPortal, PopupMenuPortalProps } from './portal/portal.js'
import type {
  PopupMenuPositioner,
  PopupMenuPositionerAlign,
  PopupMenuPositionerProps,
} from './positioner/positioner.js'

// The shared parts' props and states are our popup layer's (UI-798, UI-774
// decision 3), which every member renders: no longer Base UI's popover's
expectTypeOf<PopupMenuPortal.State>().toEqualTypeOf<OverlayPortalState>()
expectTypeOf<PopupMenuPositioner.State>().toEqualTypeOf<OverlayPositionerState>()
expectTypeOf<PopupMenuPopupState>().toExtend<OverlayPopupState>()
expectTypeOf<PopupMenuBackdrop.State>().toEqualTypeOf<OverlayBackdropState>()
expectTypeOf<PopupMenuArrow.State>().toEqualTypeOf<OverlayArrowState>()

// The positioner takes every placement prop, with `'list-start'` alignment
type Placement = Omit<OverlayPlacementProps, 'align' | 'listStartOffset'>
expectTypeOf<Placement>().toExtend<PopupMenuPositionerProps>()
expectTypeOf<PopupMenuPositionerProps['align']>().toEqualTypeOf<
  PopupMenuPositionerAlign | undefined
>()

// Every prop Base UI's popover's parts took, each part still takes
expectTypeOf<keyof PopoverPortalProps>().toExtend<keyof PopupMenuPortalProps>()
expectTypeOf<keyof PopoverPositionerProps>().toExtend<
  keyof PopupMenuPositionerProps
>()
expectTypeOf<keyof PopoverPopupProps>().toExtend<keyof PopupMenuPopupProps>()
expectTypeOf<keyof PopoverBackdropProps>().toExtend<
  keyof PopupMenuBackdropProps
>()
expectTypeOf<keyof PopoverArrowProps>().toExtend<keyof PopupMenuArrowProps>()

// Every value Base UI's popover's parts took, each part still takes (the
// focus props' callbacks, the placement props, `container`, the event
// handlers' `preventBaseUIHandler()`), but a `className`, `render` or `style`
// function, whose state is ours (a positioner's `align` can be
// `'list-start'`)
type BaseUIValues<Props> = Omit<Props, 'className' | 'render' | 'style'>
expectTypeOf<
  BaseUIValues<PopoverPortalProps>
>().toExtend<PopupMenuPortalProps>()
expectTypeOf<
  BaseUIValues<PopoverPositionerProps>
>().toExtend<PopupMenuPositionerProps>()
expectTypeOf<BaseUIValues<PopoverPopupProps>>().toExtend<PopupMenuPopupProps>()
expectTypeOf<
  BaseUIValues<PopoverBackdropProps>
>().toExtend<PopupMenuBackdropProps>()
expectTypeOf<BaseUIValues<PopoverArrowProps>>().toExtend<PopupMenuArrowProps>()

// An event handler's event has `preventBaseUIHandler()`, as Base UI's
// parts type it, so an inline handler can call it (the bivariant handler
// types let the check above pass without it)
type HandlerEvent<Handler> =
  NonNullable<Handler> extends (event: infer Event) => unknown ? Event : never
expectTypeOf<HandlerEvent<PopupMenuPortalProps['onClick']>>().toHaveProperty(
  'preventBaseUIHandler',
)
expectTypeOf<
  HandlerEvent<PopupMenuPositionerProps['onPointerDown']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<HandlerEvent<PopupMenuPopupProps['onKeyDown']>>().toHaveProperty(
  'preventBaseUIHandler',
)
expectTypeOf<
  HandlerEvent<PopupMenuBackdropProps['onPointerDown']>
>().toHaveProperty('preventBaseUIHandler')
expectTypeOf<HandlerEvent<PopupMenuArrowProps['onClick']>>().toHaveProperty(
  'preventBaseUIHandler',
)

// An anchor Base UI took: a virtual element whose rect isn't a `DOMRect`
expectTypeOf<PopoverPositionerProps['anchor']>().toExtend<
  PopupMenuPositionerProps['anchor']
>()

// A state names its fields, with no index signature: a field it hasn't is an
// error, and `Omit` keeps the rest (Select's popup and positioner, Combobox's
// positioner, pinned there), where an index signature turned them all
// `unknown`
type Indexed<State> = string extends keyof State ? true : false
expectTypeOf<Indexed<OverlayPortalState>>().toEqualTypeOf<false>()
expectTypeOf<Indexed<OverlayPositionerState>>().toEqualTypeOf<false>()
expectTypeOf<Indexed<OverlayPopupState>>().toEqualTypeOf<false>()
expectTypeOf<Indexed<OverlayBackdropState>>().toEqualTypeOf<false>()
expectTypeOf<Indexed<OverlayArrowState>>().toEqualTypeOf<false>()
expectTypeOf<Indexed<OverlayTriggerState>>().toEqualTypeOf<false>()

// The popup's alignment is Base UI's popup's: a `list-start` placement's is
// `start` (the shared positioner alone marks itself `list-start`)
expectTypeOf<PopupMenuPopupState['align']>().toEqualTypeOf<
  Popover.Popup.State['align']
>()
