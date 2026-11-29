'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useStableCallback } from '@base-ui/utils/useStableCallback'
import { useValueAsRef } from '@base-ui/utils/useValueAsRef'
import { warn } from '@base-ui/utils/warn'
import {
  createLayer,
  type LayerCloseCause,
  type LayerController,
  type LayerDismissal,
  type LayerEnvironment,
  type LayerFinalFocus,
  type LayerInitialFocus,
  type LayerOpenType,
  type OpenRequestResult,
  type OutsidePressMode,
} from '@bazza-ui/menu-core'
import * as React from 'react'
import {
  type DomLayerEnvironment,
  domLayerEnvironment,
} from './dom-environment.js'

/** A popup's layer, on the DOM. */
export type DomLayer = LayerController<Node, Event>

/**
 * The layer of the popup a part renders in: a layer opened inside it (a
 * submenu, a menu in its popup) nests in it.
 */
export const LayerContext = React.createContext<DomLayer | null>(null)

/** The layer of the popup a part renders in, if any. */
export function useMaybeLayer(): DomLayer | null {
  return React.useContext(LayerContext)
}

export interface UseLayerParams {
  /** Whether the popup is open, as committed. */
  open: boolean
  /** Whether `target` is inside the popup's own elements (popup, trigger). */
  contains: (target: Node) => boolean
  getPopup: () => Element | null
  /** Its trigger, which nests the layer when no `LayerContext` does. */
  getTrigger?: (() => Element | null) | undefined
  /** Elements outside the popup that don't dismiss it. */
  isExempt?: ((target: Node) => boolean) | undefined
  /**
   * Whether something else claimed `event` for the popup (the menu tree's
   * registry), besides the popup's own handlers.
   */
  claimed?: ((event: Event) => boolean) | undefined
  /** @default 'pointerdown' */
  outsidePress?: OutsidePressMode | false | undefined
  /** @default true */
  escapeKey?: boolean | undefined
  /** @default true */
  focusOut?: boolean | undefined
  /** How the popup opened, read as it opens. @default '' (unknown) */
  openType?: LayerOpenType | undefined
  /**
   * Where focus moves as it opens (by default, the popup on a touch's
   * open, else its first tabbable element, else the popup).
   */
  initialFocus?: LayerInitialFocus<Node> | undefined
  /** Where focus returns once its exit completes. @default true */
  finalFocus?: LayerFinalFocus<Node> | undefined
  /**
   * What closed the popup, read as it closes, for where focus returns. Left
   * out, the dismissal its layer last asked for.
   */
  getCloseCause?: (() => LayerCloseCause<Event> | undefined) | undefined
  /** Asks for a dismissal; returns what became of it. */
  onDismiss: (dismissal: LayerDismissal<Event>) => OpenRequestResult
}

/** Handlers the popup element takes, after its consumer's. */
export interface LayerPopupProps {
  /** Feeds the popup's keys to its layer before they reach the document. */
  onKeyDown: (event: React.KeyboardEvent) => void
  /**
   * Claim the events dispatched through the popup in the React tree, so
   * content it portals out (a consumer's popover) is inside it.
   */
  onPointerDownCapture: (event: React.SyntheticEvent) => void
  onMouseDownCapture: (event: React.SyntheticEvent) => void
  onClickCapture: (event: React.SyntheticEvent) => void
  onTouchMoveCapture: (event: React.SyntheticEvent) => void
  onTouchEndCapture: (event: React.SyntheticEvent) => void
}

/**
 * Handlers the trigger takes, and any element outside the popup that keeps
 * focus while it's open (a combobox's input, a suggestion menu's host).
 */
export interface LayerTriggerProps {
  /**
   * Feeds its keys to the layer before they reach the document, so an
   * `Escape` the layer closes on doesn't close a dialog it's in too.
   */
  onKeyDown: (event: React.KeyboardEvent) => void
}

export interface UseLayerReturn {
  layer: DomLayer
  popupProps: LayerPopupProps
  triggerProps: LayerTriggerProps
  /**
   * Call once the popup's exit completes (it unmounted, its exit animation
   * done): focus returns then (`finalFocus`).
   */
  onExitComplete: () => void
}

/**
 * A popup's layer (`createLayer`) on its document: what dismisses the
 * popup while it's open, asked through `onDismiss`. Open while `open` is;
 * nested in the layer of the `LayerContext` it renders in, else in the
 * layer holding its trigger. The popup element takes `popupProps`, and
 * provides `layer` in a `LayerContext` around its content. The trigger
 * takes `triggerProps`, and so does any element outside the popup that
 * keeps focus while it's open: a key reaches the document after a dialog
 * the popup is in hears it.
 *
 * The layer reads its document, and the elements whose focus moves it
 * hears, as it opens: open it (`open`) only once the popup element exists.
 */
export function useLayer(params: UseLayerParams): UseLayerReturn {
  const parent = useMaybeLayer()
  const latest = useValueAsRef(params)
  const onDismiss = useStableCallback(params.onDismiss)

  const [{ layer, claims, fed }] = React.useState(() => {
    const claimed = new WeakSet<Event>()
    const keys = new WeakSet<Event>()
    return {
      claims: claimed,
      fed: keys,
      layer: createLayer<Node, Event>({
        // The popup's document, as it opens (none while rendering on a
        // server; an iframe's, for a popup portaled into one)
        environment: () => {
          const environment = domLayerEnvironment(
            latest.current.getPopup()?.ownerDocument ??
              latest.current.getTrigger?.()?.ownerDocument ??
              document,
          )
          return process.env.NODE_ENV !== 'production'
            ? warnOfUnfedKeys(environment, keys, () => [
                latest.current.getPopup(),
                latest.current.getTrigger?.() ?? null,
              ])
            : environment
        },
        contains: (target) =>
          target !== null && latest.current.contains(target),
        getPopup: () => latest.current.getPopup(),
        getTrigger: () => latest.current.getTrigger?.() ?? null,
        isExempt: (target) =>
          target !== null && (latest.current.isExempt?.(target) ?? false),
        claimed: (event) =>
          claimed.has(event) || (latest.current.claimed?.(event) ?? false),
        parent: parent ?? undefined,
        onDismiss: (dismissal) => onDismiss(dismissal),
      }),
    }
  })

  const {
    outsidePress = 'pointerdown',
    escapeKey = true,
    focusOut = true,
    initialFocus,
    finalFocus = true,
  } = params
  useIsoLayoutEffect(() => {
    layer.configure({
      outsidePress,
      escapeKey,
      focusOut,
      initialFocus,
      finalFocus,
    })
  }, [layer, outsidePress, escapeKey, focusOut, initialFocus, finalFocus])

  useIsoLayoutEffect(() => {
    if (!params.open) return undefined
    layer.open(latest.current.openType)
    // Focus moving within one shadow root never reaches the document (both
    // ends are its host there): hear it on the trigger and the popup too,
    // as Base UI does. The layer reads each move once.
    const elements = [
      latest.current.getTrigger?.() ?? null,
      latest.current.getPopup(),
    ].filter((element) => element !== null)
    const onFocusOut = (event: Event) => {
      const doc = (event.currentTarget as Node).ownerDocument ?? document
      const input = domLayerEnvironment(doc).read(event)
      if (input) layer.handle(input)
    }
    for (const element of elements) {
      element.addEventListener('focusout', onFocusOut)
    }
    return () => {
      for (const element of elements) {
        element.removeEventListener('focusout', onFocusOut)
      }
      // This render's props: the close is its
      layer.close(latest.next.getCloseCause?.())
    }
  }, [layer, params.open])

  const { popupProps, triggerProps } = React.useMemo(() => {
    const claim = (event: React.SyntheticEvent) => {
      claims.add(event.nativeEvent)
    }
    const onKeyDown = (event: React.KeyboardEvent) => {
      const native = event.nativeEvent
      fed.add(native)
      const environment = domLayerEnvironment(
        (event.currentTarget as Node).ownerDocument ?? document,
      )
      if (!layer.handle(environment.readKey(native))) return
      // The layer stopped the key it closed on: so do React's handlers
      // further up (an overlay the popup is in)
      if (native.cancelBubble) event.stopPropagation()
    }
    const popup: LayerPopupProps = {
      onKeyDown,
      onPointerDownCapture: claim,
      onMouseDownCapture: claim,
      onClickCapture: claim,
      onTouchMoveCapture: claim,
      onTouchEndCapture: claim,
    }
    return { popupProps: popup, triggerProps: { onKeyDown } }
  }, [layer, claims, fed])

  const onExitComplete = React.useCallback(() => layer.exitComplete(), [layer])

  return { layer, popupProps, triggerProps, onExitComplete }
}

/**
 * In development, warns of an `Escape` from inside the popup or its trigger
 * that reached the page before its layer: their `onKeyDown` didn't feed it,
 * so a dialog the popup is in hears it too.
 */
function warnOfUnfedKeys(
  environment: DomLayerEnvironment,
  fed: WeakSet<Event>,
  getElements: () => Array<Element | null>,
): LayerEnvironment<Node, Event> {
  return {
    ...environment,
    listen: (listener) =>
      environment.listen((input) => {
        if (
          input.type === 'keydown' &&
          input.key === 'Escape' &&
          !fed.has(input.event) &&
          getElements().some((element) =>
            element?.contains(input.event.target as Node | null),
          )
        ) {
          warn(
            'useLayer: an Escape from inside the popup or its trigger reached the page before its layer. Pass `popupProps.onKeyDown` to the popup element and `triggerProps.onKeyDown` to the trigger, so the layer takes the key there first.',
          )
        }
        listener(input)
      }),
  }
}
