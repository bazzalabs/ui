'use client'

import { inertValue } from '@base-ui/utils/inertValue'
import { platform } from '@base-ui/utils/platform'
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useScrollLock } from '@base-ui/utils/useScrollLock'
import { useStableCallback } from '@base-ui/utils/useStableCallback'
import { useValueAsRef } from '@base-ui/utils/useValueAsRef'
import { visuallyHidden } from '@base-ui/utils/visuallyHidden'
import { warn } from '@base-ui/utils/warn'
import {
  activeModalEffects,
  createLayer,
  type LayerCloseCause,
  type LayerController,
  type LayerDismissal,
  type LayerEnvironment,
  type LayerFinalFocus,
  type LayerInitialFocus,
  type LayerKind,
  type LayerModalEffects,
  type LayerOpenType,
  type LayerOuterGuard,
  NO_MODAL_EFFECTS,
  type OpenRequestResult,
  type OutsidePressMode,
} from '@bazza-ui/menu-core'
import * as React from 'react'
import {
  baseUIPopupOpenInside,
  focusInside as controlFocusInside,
  cutoutClipPath,
  type DomLayerEnvironment,
  domLayerEnvironment,
  isNode,
  LAYER_FOCUS_GUARD,
  LAYER_PORTAL,
  restoreFocusToPopup,
} from './dom-environment.js'

export { LAYER_PORTAL } from './dom-environment.js'

/** A popup's layer, on the DOM. */
export type DomLayer = LayerController<Node, Event>

/**
 * The layer of the popup a part renders in: a layer opened inside it (a
 * submenu, a menu in its popup) nests in it.
 */
export const LayerContext =
  /* @__PURE__ */ React.createContext<DomLayer | null>(null)

/** The layer of the popup a part renders in, if any. */
export function useMaybeLayer(): DomLayer | null {
  return React.useContext(LayerContext)
}

export interface UseLayerParams {
  /** Whether the popup is open, as committed. */
  open: boolean
  /**
   * Whether the popup is on the page, open or exiting: its content stays
   * out of Tab's order while focus is outside it until it unmounts, as
   * Base UI's portal keeps it. Left out, while it's open.
   */
  mounted?: boolean | undefined
  /**
   * Whether the popup is shown, open or exiting: not closed and kept
   * mounted. Focus lost from inside it goes back to it only while it is
   * (Base UI's `restoreFocus`, its focus manager on while it's mounted by
   * presence). Left out, while it's on the page (`mounted`).
   */
  shown?: boolean | undefined
  /** Whether `target` is inside the popup's own elements (popup, trigger). */
  contains: (target: Node) => boolean
  /**
   * Whether `target` is in a popup it holds beside its own (the menu
   * tree's): focus leaving it leaves as from the popup (`containsPopups`).
   */
  containsPopups?: ((target: Node) => boolean) | undefined
  getPopup: () => Element | null
  /** Its trigger, which nests the layer when no `LayerContext` does. */
  getTrigger?: (() => Element | null) | undefined
  /**
   * What its modal backdrop is cut out around (`cutoutTrigger`). Left out,
   * its trigger.
   */
  getCutout?: (() => Element | null) | undefined
  /**
   * The element positioning the popup, whose width a touch's open measures
   * (`lockScroll`). Left out, the popup.
   */
  getPositioner?: (() => Element | null) | undefined
  /** Elements outside the popup that don't dismiss it. */
  isExempt?: ((target: Node) => boolean) | undefined
  /**
   * Elements outside the popup a press on is decided by its click whatever
   * its outside press (`LayerOptions.decidedByClick`).
   */
  decidedByClick?: ((target: Node) => boolean) | undefined
  /**
   * Whether something outside the popup claimed `event`'s press for it (the
   * menu tree's registry), besides the popup's own handlers: it's no outside
   * press, but the focus it takes leaves the popup, as Base UI's dismissal
   * reads it (`pressClaimed`).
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
  /**
   * Keeps Tab inside the popup (the Dialog kind): its focus guards wrap,
   * and focus moving out doesn't dismiss it.
   * @default false
   */
  trapFocus?: boolean | undefined
  /**
   * The popup's kind, for its modal effects' rules (a hover's open, a
   * touch's). Its effects are each set on their own; `modalSettings` gives
   * them all for a kind's `modal`.
   * @default 'popover'
   */
  kind?: LayerKind | undefined
  /** The page outside the popup is `aria-hidden` (UI-770). @default false */
  hideOutside?: boolean | undefined
  /** The page outside the popup is marked (UI-769). @default false */
  markOutside?: boolean | undefined
  /** Locks the page's scroll while it's open. @default false */
  lockScroll?: boolean | undefined
  /** A backdrop takes presses outside the popup (`backdropProps`). @default false */
  blockOutsidePointer?: boolean | undefined
  /** The backdrop is cut out around the trigger. @default false */
  cutoutTrigger?: boolean | undefined
  /**
   * Renders focus guards around the popup (`focusGuards`). An anchor's
   * popup (the Combobox kind) has none, as Base UI's Combobox: Tab inside
   * it follows the page's order, and leaving it that way doesn't dismiss
   * it. A trap wraps through its guards.
   * @default true
   */
  focusGuards?: boolean | undefined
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
 * Handlers the trigger takes. An element outside the popup that keeps focus
 * while it's open (a combobox's input, a suggestion menu's host) takes
 * `anchorProps` instead.
 */
export interface LayerTriggerProps {
  /**
   * Feeds its keys to the layer before they reach the document, so an
   * `Escape` the layer closes on doesn't close a dialog it's in too; Tab
   * goes into the open popup, as Base UI's focus guards take it.
   */
  onKeyDown: (event: React.KeyboardEvent) => void
}

/**
 * Handlers an element outside the popup that keeps focus while it's open
 * takes: its keys reach the layer first, as the trigger's do, and Tab
 * leaves it as the page has it (focus moving out then dismisses).
 */
export interface LayerAnchorProps {
  onKeyDown: (event: React.KeyboardEvent) => void
}

/**
 * One of the focus guards rendered around the popup element, as its
 * siblings: a `<span>` just before it (`start`), and one just after it
 * (`end`). Tab past them leaves the popup as Base UI's portal focus guards
 * take it, or wraps inside it with `trapFocus`; reached from outside, they
 * pass focus by.
 */
export interface LayerFocusGuardProps {
  ref: React.RefCallback<HTMLElement>
  tabIndex: 0
  /** VoiceOver's virtual cursor triggers a `button` (WebKit), as Base UI's. */
  role: 'button' | undefined
  'aria-hidden': true | undefined
  style: React.CSSProperties
  'data-layer-focus-guard': ''
  onFocus: (event: React.FocusEvent) => void
}

/**
 * The backdrop a modal popup puts over the page, rendered as the popup's
 * sibling, before it: a fixed `<div>`, cut out around the trigger
 * (`clip-path`), as Base UI's internal backdrop.
 */
export interface LayerBackdropProps {
  role: 'presentation'
  /**
   * Base UI's marker, while open: its own popups' outside presses count
   * it. It goes as the close starts, as Base UI's unmarking takes it off
   * its own backdrop, which stays while the popup exits.
   */
  'data-base-ui-inert': '' | undefined
  /** While the popup exits: presses reach the page under it. */
  inert: boolean | undefined
  style: React.CSSProperties
}

/**
 * The focus guards outside the popup, as Base UI renders them while a popup
 * that doesn't trap focus is open: just before and just after its trigger
 * (while it's mounted, opened from that trigger), and just before and just
 * after where its portal renders (while it's open), with the portal's
 * `aria-owns` span between those two. Shift+Tab from the page after them
 * enters the popup at its end; Tab onto the trigger's from the page before
 * it, or Shift+Tab off the trigger, closes it.
 */
export interface LayerOuterGuards {
  beforeTrigger: LayerFocusGuardProps
  afterTrigger: LayerFocusGuardProps
  /** None for a hover's open, as Base UI's portal renders none then. */
  beforePortal: LayerFocusGuardProps | null
  afterPortal: LayerFocusGuardProps | null
}

export interface UseLayerReturn {
  layer: DomLayer
  /** The modal effects in force (its layer's snapshot). */
  modal: LayerModalEffects
  /**
   * The backdrop's props, while `blockOutsidePointer` is in force (its
   * popup exiting too), else `null`: render it while the popup is.
   */
  backdropProps: LayerBackdropProps | null
  popupProps: LayerPopupProps
  triggerProps: LayerTriggerProps
  anchorProps: LayerAnchorProps
  /** `null` with `focusGuards` false: the popup renders none. */
  focusGuards: {
    start: LayerFocusGuardProps
    end: LayerFocusGuardProps
  } | null
  /** `null` with `focusGuards` false, or while it traps focus. */
  outerGuards: LayerOuterGuards | null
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
 *
 * The popup's portal container carries `LAYER_PORTAL` (or Base UI's
 * `data-base-ui-portal`), and a popup nested in it portals inside it: the
 * marks outside an open popup (`markOutside`) leave alone the portals
 * nested in its own, open or not, as Base UI's do.
 */
export function useLayer(params: UseLayerParams): UseLayerReturn {
  const parent = useMaybeLayer()
  const latest = useValueAsRef(params)
  const onDismiss = useStableCallback(params.onDismiss)

  const [guards] = React.useState(() => new Set<Element>())
  // Its guards outside the popup, by which they are: not its own elements,
  // but passed over
  const [outer] = React.useState(() => new Map<LayerOuterGuard, Element>())
  // Puts the popup back in Tab's order (`keepTabOrder`), while it's open
  const [focusInside] = React.useState(() => ({ enable: () => {} }))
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
        // Its focus guards are its own elements: focus on one hasn't left
        contains: (target) =>
          target !== null &&
          (latest.current.contains(target) || guards.has(target as Element)),
        containsPopups: (target) =>
          latest.current.containsPopups?.(target) ?? false,
        getPopup: () => latest.current.getPopup(),
        getTrigger: () => latest.current.getTrigger?.() ?? null,
        getPositioner: () =>
          latest.current.getPositioner?.() ?? latest.current.getPopup(),
        // Its focus guards: `aria-hidden` leaves them alone, as Base UI's
        getInsideElements: () => [...guards],
        getOuterGuards: () => Object.fromEntries(outer),
        // Decision 3: an Escape is a consumer's Base UI popup's while one
        // is open inside the popup (`baseUIPopupOpenInside`)
        hasForeignPopupInside: () =>
          baseUIPopupOpenInside(latest.current.getPopup()),
        // Only as a guard outside the popup takes focus in
        enableFocusInside: () => focusInside.enable(),
        isExempt: (target) =>
          target !== null && (latest.current.isExempt?.(target) ?? false),
        decidedByClick: (target) =>
          latest.current.decidedByClick?.(target) ?? false,
        claimed: (event) => claimed.has(event),
        pressClaimed: (event) => latest.current.claimed?.(event) ?? false,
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
    trapFocus = false,
    focusGuards = true,
    kind = 'popover',
    hideOutside = false,
    markOutside = false,
    lockScroll = false,
    blockOutsidePointer = false,
    cutoutTrigger = false,
  } = params
  useIsoLayoutEffect(() => {
    layer.configure({
      outsidePress,
      escapeKey,
      focusOut,
      initialFocus,
      finalFocus,
      trapFocus,
      kind,
      hideOutside,
      markOutside,
      lockScroll,
      blockOutsidePointer,
      cutoutTrigger,
    })
  }, [
    layer,
    outsidePress,
    escapeKey,
    focusOut,
    initialFocus,
    finalFocus,
    trapFocus,
    kind,
    hideOutside,
    markOutside,
    lockScroll,
    blockOutsidePointer,
    cutoutTrigger,
  ])

  const subscribe = React.useCallback(
    (listener: () => void) => layer.subscribe(listener),
    [layer],
  )
  const modal = React.useSyncExternalStore(
    subscribe,
    () => layer.getSnapshot().modal,
    () => NO_MODAL_EFFECTS,
  )
  // The press that closed it, its cover taking it until it's over
  // (UI-803)
  const holdsPress = React.useSyncExternalStore(
    subscribe,
    () => layer.holdsPress(),
    () => false,
  )
  // Base UI's lock, sharing its count with Base UI's own popups (D2); its
  // element only names the document
  useScrollLock(
    modal.lockScroll,
    params.getTrigger?.() ?? params.getPopup() ?? null,
  )

  useIsoLayoutEffect(() => {
    if (!params.open) return undefined
    // Its content back in Tab's order before the layer finds where focus
    // goes, as Base UI's portal enables focus inside as it opens: a popup
    // kept mounted, or reopened as it exits, may have it out of order
    focusInside.enable()
    layer.open(latest.current.openType)
    return () => {
      followed.focusOut([])
      // This render's props: the close is its
      layer.close(latest.next.getCloseCause?.())
    }
  }, [layer, params.open])

  // What it hears on its elements, which may mount a commit after it opens
  // or change (a portal into an iframe): followed in each commit
  // - focus moving out of the trigger or the popup, while it's open: focus
  //   moving within one shadow root never reaches the document (both ends
  //   are its host there), so it's heard there too, as Base UI does (the
  //   layer reads each move once);
  // - its popup in Tab's order only while focus is inside it, from its
  //   open until it unmounts (`keepTabOrder`).
  const onPage = params.open || (params.mounted ?? false)
  const [followed] = React.useState(() => {
    let focusOutOn: Element[] = []
    const onFocusOut = (event: Event) => {
      const doc = (event.currentTarget as Node).ownerDocument ?? document
      const input = domLayerEnvironment(doc).read(event)
      if (input) layer.handle(input)
    }
    // Focus lost to the page from inside the popup (what had it went) goes
    // back to the popup, as Base UI's `restoreFocus: 'popup'`: while it's on
    // the page, as it exits too, unless a hover opened it (Base UI's focus
    // manager is off for a hover's open)
    let restoreOn: Element | null = null
    const onRestore = (event: Event) => {
      const popup = restoreOn
      if (!popup) return
      // Its retry a frame later only while it's still on the page
      restoreFocusToPopup(event as FocusEvent, popup, () => restoreOn === popup)
    }
    let tabOrderOf: Element | null = null
    let stopTabOrder = () => {}
    return {
      focusOut(elements: Element[]) {
        if (
          elements.length === focusOutOn.length &&
          elements.every((element, index) => element === focusOutOn[index])
        ) {
          return
        }
        for (const element of focusOutOn) {
          element.removeEventListener('focusout', onFocusOut)
        }
        focusOutOn = elements
        for (const element of focusOutOn) {
          element.addEventListener('focusout', onFocusOut)
        }
      },
      restore(popup: Element | null) {
        if (popup === restoreOn) return
        restoreOn?.removeEventListener('focusout', onRestore)
        restoreOn = popup
        restoreOn?.addEventListener('focusout', onRestore)
      },
      tabOrder(popup: Element | null, start: (popup: Element) => () => void) {
        if (popup === tabOrderOf) return
        stopTabOrder()
        stopTabOrder = () => {}
        tabOrderOf = popup
        if (popup) stopTabOrder = start(popup)
      },
    }
  })
  // Whether a hover opened it, kept as it exits
  const hoverOpen = React.useRef(false)
  useIsoLayoutEffect(() => {
    if (params.open) hoverOpen.current = params.openType === 'hover'
    followed.restore(
      (params.open || (params.shown ?? onPage)) && !hoverOpen.current
        ? latest.current.getPopup()
        : null,
    )
    if (params.open) {
      followed.focusOut(
        [
          latest.current.getTrigger?.() ?? null,
          latest.current.getPopup(),
        ].filter((element) => element !== null),
      )
    }
    followed.tabOrder(onPage ? latest.current.getPopup() : null, (popup) =>
      keepTabOrder(
        layer,
        popup,
        guards,
        latest.current.trapFocus ?? false,
        (node) => latest.current.contains(node),
        focusInside,
      ),
    )
  })
  // Unmounted: nothing heard on its elements any more
  useIsoLayoutEffect(
    () => () => {
      followed.focusOut([])
      followed.restore(null)
      followed.tabOrder(null, () => () => {})
    },
    [followed],
  )

  // A click keeping a hover's open counts as a click's (Base UI's popover
  // reads its latest open reason)
  useIsoLayoutEffect(() => {
    if (params.open) layer.updateOpenType(params.openType ?? '')
  }, [layer, params.open, params.openType])

  // Its elements may mount a commit after it opens (a portal that finds its
  // container in a layout effect, one into an iframe): the layer measures
  // them again, and follows its popup to its document. A part rendered
  // elsewhere calls `layer.measure()` itself.
  useIsoLayoutEffect(() => {
    if (params.open) layer.measure()
  })

  // As Base UI's guards: a `button` under VoiceOver on WebKit, after
  // hydration
  const [guardRole, setGuardRole] = React.useState<'button' | undefined>()
  useIsoLayoutEffect(() => {
    if (platform.screenReader.voiceOver && platform.engine.webkit) {
      setGuardRole('button')
    }
  }, [])

  const hoverOpened = params.open && params.openType === 'hover'
  const value = React.useMemo(() => {
    /** Whether a handler on the popup before the layer's skipped Base UI's. */
    const skippedBefore = (event: React.KeyboardEvent) =>
      (event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented ===
      true
    /**
     * Whether a handler on the popup before the layer's took the key, as
     * Base UI's popup reads it: it skipped Base UI's handler
     * (`preventBaseUIHandler()`) and stopped the key's propagation, as
     * `endHandledEvent` does with the Escape that cancels a gesture.
     * Either alone still reaches the layer, as Base UI's dismissal; so
     * does a prevented default, which Base UI's popup doesn't read.
     */
    const handledBefore = (event: React.KeyboardEvent) =>
      event.isPropagationStopped() && skippedBefore(event)
    const claim = (event: React.SyntheticEvent) => {
      claims.add(event.nativeEvent)
    }
    const onKeyDown = (
      event: React.KeyboardEvent,
      handled = false,
      propagates = false,
    ) => {
      const native = event.nativeEvent
      fed.add(native)
      const environment = domLayerEnvironment(
        (event.currentTarget as Node).ownerDocument ?? document,
      )
      if (!layer.handle(environment.readKey(native, handled, propagates))) {
        return
      }
      // A key it closes on that goes on up closes it at the document (the
      // layer's `listenAtDocument`)
      if (propagates) return
      // The layer stopped the key it closed on: so do React's handlers
      // further up (an overlay the popup is in)
      if (native.cancelBubble) event.stopPropagation()
    }
    const isTab = (event: React.KeyboardEvent) =>
      event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey
    const popupProps: LayerPopupProps = {
      onKeyDown(event) {
        // A key a handler before skipped Base UI's popup's handler for
        // goes on up, as Base UI's does, unless it stopped it too
        onKeyDown(
          event,
          handledBefore(event),
          skippedBefore(event) && !event.isPropagationStopped(),
        )
        // Trapped, with nothing to take it: Tab stays where it is
        if (isTab(event) && layer.holdsTab()) event.preventDefault()
      },
      onPointerDownCapture: claim,
      onMouseDownCapture: claim,
      onClickCapture: claim,
      onTouchMoveCapture: claim,
      onTouchEndCapture: claim,
    }
    const triggerProps: LayerTriggerProps = {
      onKeyDown(event) {
        onKeyDown(event)
        if (!isTab(event) || event.shiftKey) return
        focusInside.enable()
        if (layer.tabIntoPopup()) event.preventDefault()
      },
    }
    const guardProps = (
      register: (element: Element, on: boolean) => void,
      onFocus: (event: React.FocusEvent, from: Node | null) => void,
    ): LayerFocusGuardProps => {
      let current: Element | null = null
      return {
        ref: (element) => {
          if (current) register(current, false)
          current = element
          if (element) register(element, true)
        },
        tabIndex: 0,
        role: guardRole,
        'aria-hidden': guardRole ? undefined : true,
        style: visuallyHidden,
        [LAYER_FOCUS_GUARD]: '',
        onFocus: (event) => {
          const from = event.relatedTarget
          onFocus(event, isNode(from) ? from : null)
        },
      }
    }
    const guard = (which: 'start' | 'end') =>
      guardProps(
        (element, on) => {
          if (on) guards.add(element)
          else guards.delete(element)
        },
        (event, from) => layer.focusGuard(which, event.nativeEvent, from),
      )
    const outerGuard = (which: LayerOuterGuard) =>
      guardProps(
        (element, on) => {
          if (on) outer.set(which, element)
          else if (outer.get(which) === element) outer.delete(which)
        },
        (event, from) =>
          layer.outerGuard(which, event.currentTarget, event.nativeEvent, from),
      )
    // A hover's open, as Base UI's: its focus manager is off, so the popup
    // renders no guards, nor does its portal (nor its `aria-owns` span), and
    // the guard after the trigger moves focus nowhere
    const inertGuard = guardProps(
      () => {},
      () => {},
    )
    return {
      popupProps,
      triggerProps,
      anchorProps: { onKeyDown },
      focusGuards:
        focusGuards && !hoverOpened
          ? { start: guard('start'), end: guard('end') }
          : null,
      outerGuards:
        focusGuards && !trapFocus
          ? {
              beforeTrigger: outerGuard('before-trigger'),
              afterTrigger: hoverOpened
                ? inertGuard
                : outerGuard('after-trigger'),
              beforePortal: hoverOpened ? null : outerGuard('before-portal'),
              afterPortal: hoverOpened ? null : outerGuard('after-portal'),
            }
          : null,
    }
  }, [
    layer,
    claims,
    fed,
    guards,
    outer,
    guardRole,
    focusInside,
    focusGuards,
    trapFocus,
    hoverOpened,
  ])

  const onExitComplete = React.useCallback(() => layer.exitComplete(), [layer])

  // While open, the backdrop renders in the commit the popup opens in, as
  // Base UI's: the layer's snapshot tells of it only from its layout effect,
  // after the marks went outside the popup, which hide the backdrop too.
  // Once closed, it stays as the snapshot keeps it while the popup exits.
  const backdrop = params.open
    ? activeModalEffects(
        {
          kind,
          trapFocus,
          hideOutside,
          markOutside,
          lockScroll,
          blockOutsidePointer,
          cutoutTrigger,
        },
        { openType: params.openType ?? '' },
      )
    : modal
  // Cut out where the trigger is as it renders, as Base UI's backdrop
  const backdropProps: LayerBackdropProps | null = backdrop.blockOutsidePointer
    ? {
        role: 'presentation',
        'data-base-ui-inert': params.open ? '' : undefined,
        // Inert as the popup closes, but through the press that closed it:
        // its release and click land on it, as its `pointerdown` did
        inert: inertValue(!params.open && !holdsPress),
        style: {
          position: 'fixed',
          inset: 0,
          userSelect: 'none',
          WebkitUserSelect: 'none',
          clipPath: backdrop.cutoutTrigger
            ? cutoutClipPath(
                (params.getCutout ?? params.getTrigger)?.() ?? null,
              )
            : undefined,
        },
      }
    : null

  return { layer, modal, backdropProps, ...value, onExitComplete }
}

/**
 * Keeps the popup in Tab's order only while focus is inside it, as Base
 * UI's portal does: once focus leaves it for an element outside, its
 * tabbable elements leave Tab's order (`disableFocusInside`), so Tab across
 * the page passes it by, and they come back as focus enters it again. Its
 * focus guards are tabbable only while focus is inside it (an anchor's
 * focus never is: Tab from it passes them by). A trap keeps both.
 */
function keepTabOrder(
  layer: DomLayer,
  popup: Element | null,
  guards: Set<Element>,
  trapFocus: boolean,
  ownElement: (node: Node) => boolean,
  focusInside: { enable: () => void },
): () => void {
  // By its node type: a popup in an iframe is that window's element
  if (trapFocus || !isNode(popup) || popup.nodeType !== 1) return () => {}
  // Heard on its portal's element, as Base UI's portal hears it: focus
  // leaving a popover portaled inside it leaves this one too
  const container =
    popup.closest(`[${LAYER_PORTAL}], [data-base-ui-portal]`) ?? popup
  const inside = (node: EventTarget | null) =>
    isNode(node) &&
    (container.contains(node) ||
      popup.contains(node) ||
      guards.has(node as Element) ||
      // A layer nested in it
      (layer.contains(node) && !ownElement(node)))
  const content = controlFocusInside(popup as HTMLElement)
  const setGuards = (tabbable: boolean) => {
    for (const guard of guards)
      (guard as HTMLElement).tabIndex = tabbable ? 0 : -1
  }
  const enable = () => {
    content.enable()
    setGuards(true)
  }
  const onFocusIn = (event: Event) => {
    if (!inside((event as FocusEvent).relatedTarget)) enable()
  }
  const onFocusOut = (event: Event) => {
    const to = (event as FocusEvent).relatedTarget
    if (to && !inside(to)) {
      content.disable()
      setGuards(false)
    }
  }
  // Focus may be inside already: an `autoFocus` child, or one that focused
  // itself from its own layout effect, before this one
  setGuards(inside(domLayerEnvironment(popup.ownerDocument).activeElement()))
  focusInside.enable = enable
  const targets = [container, ...guards]
  for (const target of targets) {
    target.addEventListener('focusin', onFocusIn)
    target.addEventListener('focusout', onFocusOut)
  }
  return () => {
    for (const target of targets) {
      target.removeEventListener('focusin', onFocusIn)
      target.removeEventListener('focusout', onFocusOut)
    }
    focusInside.enable = () => {}
    content.enable()
  }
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
        // A script's key at the window is at no node: `contains` throws for
        // it
        const target = input.event.target
        if (
          input.type === 'keydown' &&
          input.key === 'Escape' &&
          // A key the layer leaves alone anyway (an IME's, or one a handler
          // already prevented, as an anchor's own keymap does) isn't missed
          !input.composing &&
          !input.handled &&
          !fed.has(input.event) &&
          isNode(target) &&
          getElements().some((element) => element?.contains(target))
        ) {
          warn(
            'useLayer: an Escape from inside the popup or its trigger reached the page before its layer. Pass `popupProps.onKeyDown` to the popup element and `triggerProps.onKeyDown` to the trigger, so the layer takes the key there first.',
          )
        }
        listener(input)
      }),
  }
}
