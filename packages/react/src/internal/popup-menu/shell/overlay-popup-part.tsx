'use client'

import { useStableCallback } from '@base-ui/utils/useStableCallback'
import type {
  LayerFinalFocus,
  LayerFocusTarget,
  LayerInitialFocus,
  LayerOpenType,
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
import {
  composeHandlers,
  thenAlways,
  usePart,
} from '../../../utils/use-part.js'
import { LayerContext } from '../layer/use-layer.js'
import {
  useOverlayLayer,
  useOverlayRoot,
  usePopupOpenComplete,
} from './overlay-root.js'

// ============================================================================
// What our popups share (UI-700): a popover's (`OverlayPopup`, placed by its
// positioner, with its hover open) and a dialog's (`OverlayDialogPopup`,
// with neither, as Base UI's `Dialog.Popup`): its root's `popupElement`, its
// focus moving in and back, its keys and presses its layer hears, and its
// focus guards beside it. Neither the positioner nor the hover open is
// imported here, so a dialog ships neither.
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

/** A popup's props, its state's `className`, `render` and `style` aside. */
export interface OverlayPopupPartProps<State>
  extends WithPreventableBaseHandlers<ComponentProps<'div', State>> {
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

/**
 * A focus target as the popup keeps it: a function through one that calls
 * the latest (the layer calls it as the popup opens or closes, never while
 * rendering), so an inline one doesn't sync the layer again on every render;
 * a boolean or a ref as it is.
 */
function useStableFocusTarget(
  target: OverlayFocusTarget | undefined,
): OverlayFocusTarget | undefined {
  const latest = useStableCallback(
    typeof target === 'function' ? target : undefined,
  )
  return typeof target === 'function' ? latest : target
}

/** A popup's own attributes for its state, as Base UI's popups map them. */
export type PopupStateAttributes = Record<
  string,
  (value: unknown) => Record<string, string> | null
>

export interface OverlayPopupPartOwnProps<State> {
  /** Its state, which its `className`, `render` and `style` get. */
  state: State
  /** Its state's own data attributes, the rest as Base UI's are by default. */
  stateAttributesMapping: PopupStateAttributes
  /** `hidden` while its root isn't mounted (kept mounted): a dialog's. */
  hidden?: boolean | undefined
  /** `--nested-dialogs`: a dialog's count of the dialogs open in it. */
  nestedDialogs?: number | undefined
  /**
   * Its own key handling after the consumer's, which the consumer's
   * `preventBaseUIHandler()` skips: a dialog's composite keys stopped.
   */
  onOwnKeyDown?: ((event: React.KeyboardEvent<HTMLElement>) => void) | undefined
}

/**
 * A popup's element, as Base UI's popover and dialog popups render it: a
 * `dialog` (`tabIndex` -1), its id the root's unless it sets one (the
 * trigger's `aria-controls`), its transitions off while `starting`. It's
 * its root's `popupElement`: its layer opens once it's on the page, moves
 * focus into it (`initialFocus`) and back once it closes (`finalFocus`),
 * and hears its keys and claims its presses whatever its consumer's
 * handlers do (a key it closes on mustn't reach a dialog it's in; a press
 * on content it portals out isn't outside it). Its layer's focus guards go
 * beside it, and its content nests in its layer (`LayerContext`). It
 * reports its open complete (`usePopupOpenComplete`). Called from a popup
 * part's render, its hooks the part's: no component of its own.
 */
export function OverlayPopupPart<State extends Record<string, unknown>>(
  props: OverlayPopupPart.Props<State>,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
): React.ReactElement {
  const {
    state,
    stateAttributesMapping,
    hidden,
    nestedDialogs,
    onOwnKeyDown,
    render,
    className,
    style,
    initialFocus: initialFocusProp,
    finalFocus: finalFocusProp,
    children,
    ...rest
  } = props
  const initialFocus = useStableFocusTarget(initialFocusProp)
  const finalFocus = useStableFocusTarget(finalFocusProp)
  const store = useOverlayRoot()
  const { layer, popupProps, focusGuards } = useOverlayLayer()
  const open = store.useState('open')
  const mounted = store.useState('mounted')
  const transitionStatus = store.useState('transitionStatus')
  const floatingId = store.useState('floatingId')
  usePopupOpenComplete(store)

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

  const popup = usePart({
    render,
    ref: [forwardedRef, store.setPopupElement],
    state,
    stateAttributesMapping,
    props: {
      className: resolveClassName(className, state),
      style: {
        transition: transitionStatus === 'starting' ? 'none' : undefined,
        '--nested-dialogs': nestedDialogs,
        ...resolveStyle(style, state),
      } as React.CSSProperties,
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
      hidden,
      ...rest,
      // Kept: the layer hears its keys and claims its presses whatever the
      // consumer's handlers do
      onKeyDown: thenAlways(
        onOwnKeyDown
          ? composeHandlers(rest.onKeyDown, onOwnKeyDown)
          : rest.onKeyDown,
        popupProps.onKeyDown,
      ),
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
  // manager renders them: from the commit it opens in (its root syncs
  // `mounted` a commit later), so a popup kept mounted has them as its
  // layer opens and marks the page, as Base UI's
  const guards = open || mounted ? focusGuards : null
  return (
    <>
      {guards && <span {...guards.start} />}
      {popup}
      {guards && <span {...guards.end} />}
    </>
  )
}

export namespace OverlayPopupPart {
  /** Its kind's popup's state (`OverlayPopup.State`, `OverlayDialogPopup.State`). */
  export type State = Record<string, unknown>
  export interface Props<State>
    extends OverlayPopupPartProps<State>,
      OverlayPopupPartOwnProps<State> {}
}
