'use client'

import type {
  InstantType,
  LayerFinalFocus,
  LayerFocusTarget,
  LayerInitialFocus,
  LayerOpenType,
  PlacementAlign,
  PlacementSide,
  TransitionStatus,
} from '@bazza-ui/menu-core'
import * as React from 'react'
import {
  resolveClassName,
  resolveStyle,
} from '../../../utils/resolve-state-props.js'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../../utils/types.js'
import { thenAlways, usePart } from '../../../utils/use-part.js'
import { LayerContext } from '../layer/use-layer.js'
import { usePopupHover } from './overlay-hover.js'
import { useOverlayPlacement } from './overlay-positioner.js'
import {
  useOverlayLayer,
  useOverlayRoot,
  usePopupOpenComplete,
} from './overlay-root.js'

// ============================================================================
// Our own popover popup (UI-772), as Base UI's `Popover.Popup` with its
// focus manager: a `dialog` its root's layer holds (its keys, its presses,
// focus moving in as it opens and back once it closes), with Base UI's
// presence attributes and its focus guards beside it. Unwired until the
// members switch (UI-774).
// ============================================================================

/**
 * How a popup opened or closed, as Base UI's popup tells its focus
 * callbacks: a pointer's type, `'keyboard'`, or `''` when unknown (a
 * script's).
 */
export type InteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

/**
 * Where focus goes, as Base UI's popup takes it: `true` where it would by
 * default, `false` nowhere, an element's ref, or a function of how it
 * opened or closed returning one of those, an element, or nothing (no
 * move).
 */
export type OverlayFocusTarget<How = InteractionType> =
  | boolean
  | React.RefObject<HTMLElement | null>
  // biome-ignore lint/suspicious/noConfusingVoidType: Base UI's popup types its callback's return this way, so a callback that returns nothing is taken
  | ((how: How) => void | boolean | HTMLElement | null | undefined)

export type OverlayPopupState = {
  open: boolean
  side: PlacementSide
  /** Its alignment, as Base UI's popup's: a `list-start` placement's is `start`. */
  align: PlacementAlign
  instant: InstantType
  transitionStatus: TransitionStatus
}

export interface OverlayPopupProps
  extends WithPreventableBaseHandlers<
    ComponentProps<'div', OverlayPopup.State>
  > {
  /**
   * Where focus moves as it opens. Left out: the popup on a touch's open,
   * else its first tabbable element, else the popup.
   */
  initialFocus?: OverlayFocusTarget | undefined
  /** Where focus returns once it closes. @default true (its trigger) */
  finalFocus?: OverlayFocusTarget | undefined
}

/** A focus target as the layer takes it: a ref read when it's asked. */
function layerFocus<Target>(
  target: OverlayFocusTarget | undefined,
): Target | undefined {
  if (target && typeof target === 'object') {
    return (() => target.current) as Target
  }
  return target as Target | undefined
}

/**
 * The popup's `initialFocus` as the layer takes it: its function called
 * with `''` for a script's open (the layer's `null`), as Base UI's is. A
 * hover's open moves no focus, so never calls it.
 */
function layerInitialFocusOf(
  target: OverlayFocusTarget | undefined,
): LayerInitialFocus<Node> | undefined {
  if (typeof target !== 'function') {
    return layerFocus<LayerInitialFocus<Node>>(target)
  }
  // A callback returning nothing returns `undefined`: no move, as in Base UI
  return (openType: LayerOpenType) =>
    target((openType ?? '') as InteractionType) as LayerFocusTarget<Node>
}

const popupStateAttributes = {
  open: (value: unknown): Record<string, string> =>
    value ? { 'data-open': '' } : { 'data-closed': '' },
  transitionStatus: (value: unknown): Record<string, string> | null =>
    value === 'starting'
      ? { 'data-starting-style': '' }
      : value === 'ending'
        ? { 'data-ending-style': '' }
        : null,
}

/**
 * Its root's popup, as Base UI's popover popup: a `dialog` (`tabIndex`
 * -1), its id the root's unless it sets one (the trigger's
 * `aria-controls`), with `data-open` or `data-closed`, the starting and
 * ending styles (its transitions off while starting), `data-instant`,
 * `data-side` and `data-align`. It's its root's `popupElement`: its layer
 * opens once it's on the page, moves focus into it (`initialFocus`) and
 * back once it closes (`finalFocus`), and hears its keys and claims its
 * presses whatever its consumer's handlers do (a key it closes on mustn't
 * reach a dialog it's in; a press on content it portals out isn't outside
 * it). Its layer's focus guards go beside it, and its content nests in its
 * layer (`LayerContext`). It reports its open complete
 * (`usePopupOpenComplete`).
 */
export const OverlayPopup = React.forwardRef<
  HTMLDivElement,
  OverlayPopup.Props
>(function OverlayPopup(props, forwardedRef) {
  const {
    render,
    className,
    style,
    initialFocus,
    finalFocus,
    children,
    ...rest
  } = props
  const store = useOverlayRoot()
  const { layer, popupProps, focusGuards } = useOverlayLayer()
  const { side, align } = useOverlayPlacement()
  const open = store.useState('open')
  const mounted = store.useState('mounted')
  const transitionStatus = store.useState('transitionStatus')
  const instant = store.useState('instant')
  const floatingId = store.useState('floatingId')
  usePopupOpenComplete(store)
  usePopupHover(store)

  const layerInitialFocus = React.useMemo(
    () => layerInitialFocusOf(initialFocus),
    [initialFocus],
  )
  const layerFinalFocus = React.useMemo(
    () => layerFocus<LayerFinalFocus<Node>>(finalFocus),
    [finalFocus],
  )
  store.useSyncedValues({
    initialFocus: layerInitialFocus,
    finalFocus: layerFinalFocus,
  })

  const state: OverlayPopupState = {
    open,
    side,
    // Only a positioner handed `list-start` itself places so: the shared one
    // places `start`, moved by its own offset, and marks itself `list-start`
    align: align === 'list-start' ? 'start' : align,
    instant,
    transitionStatus,
  }
  const popup = usePart({
    render,
    ref: [forwardedRef, store.setPopupElement],
    state,
    stateAttributesMapping: popupStateAttributes,
    props: {
      className: resolveClassName(className, state),
      style: {
        transition: transitionStatus === 'starting' ? 'none' : undefined,
        ...resolveStyle(style, state),
      },
      children: (
        <LayerContext.Provider value={layer}>{children}</LayerContext.Provider>
      ),
    },
    // Its own attributes first: the consumer's go over them, as over Base
    // UI's popup's
    consumer: {
      id: floatingId,
      role: 'dialog',
      tabIndex: -1,
      ...rest,
      // Kept: the layer hears its keys and claims its presses whatever the
      // consumer's handlers do
      onKeyDown: thenAlways(rest.onKeyDown, popupProps.onKeyDown),
      onPointerDownCapture: thenAlways(
        rest.onPointerDownCapture,
        popupProps.onPointerDownCapture,
      ),
      onMouseDownCapture: thenAlways(
        rest.onMouseDownCapture,
        popupProps.onMouseDownCapture,
      ),
      onClickCapture: thenAlways(
        rest.onClickCapture,
        popupProps.onClickCapture,
      ),
      onTouchMoveCapture: thenAlways(
        rest.onTouchMoveCapture,
        popupProps.onTouchMoveCapture,
      ),
      onTouchEndCapture: thenAlways(
        rest.onTouchEndCapture,
        popupProps.onTouchEndCapture,
      ),
    },
    defaultTagName: 'div',
  })
  // Its focus guards beside it while it's on the page, as Base UI's focus
  // manager renders them
  const guards = mounted ? focusGuards : null
  return (
    <>
      {guards && <span {...guards.start} />}
      {popup}
      {guards && <span {...guards.end} />}
    </>
  )
})

export namespace OverlayPopup {
  export type State = OverlayPopupState
  export interface Props extends OverlayPopupProps {}
}
