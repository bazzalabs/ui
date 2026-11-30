'use client'

import { ReactStore } from '@base-ui/utils/store'
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useStableCallback } from '@base-ui/utils/useStableCallback'
import { useValueAsRef } from '@base-ui/utils/useValueAsRef'
import {
  type AnimationsEnvironment,
  type ChangeEventDetails,
  type Clock,
  createChangeEventDetails,
  HoverOpenController,
  type InstantType,
  initialPresence,
  instantTypeFor,
  type LayerCloseCause,
  type LayerFinalFocus,
  type LayerInitialFocus,
  type LayerKind,
  type LayerOpenType,
  modalSettings,
  type OpenRequestResult,
  type OutsidePressMode,
  type PhysicalSide,
  presenceFor,
  REASONS,
  realClock,
  type TransitionStatus,
  unmounted,
  whenAnimationsFinish,
  withoutTransition,
} from '@bazza-ui/menu-core'
import * as React from 'react'
import { flushSync } from 'react-dom'
import { isHTMLElement, isNode } from '../layer/dom-environment.js'
import {
  type DomLayer,
  type LayerAnchorProps,
  type LayerBackdropProps,
  type LayerFocusGuardProps,
  type LayerOuterGuards,
  type LayerPopupProps,
  type LayerTriggerProps,
  useLayer,
} from '../layer/use-layer.js'
import type { OverlayHandle } from './overlay-handle.js'
import type { OverlayTreeElements } from './overlay-shell.js'
import { useImplicitActiveTrigger } from './overlay-triggers.js'
import { markTriggerMove } from './trigger-move.js'

// ============================================================================
// Our own popover root (UI-699): open and mounted state, presence (the
// starting and ending styles, the wait for animations), the actions, how it
// opened and why, and the transitions it skips, as Base UI's popover root
// has them; and its popup's layer (UI-772), what dismisses it, moves focus
// and applies its modality. Unwired: the members switch from UI-774.
// ============================================================================

/** The layer kinds our root takes: not the dialog's. */
export type OverlayLayerKind = Exclude<LayerKind, 'dialog'>

/** An open change the root's parts ask for, with what made it. */
export type OverlayOpenChangeDetails = ChangeEventDetails<string>

/** What a popover's actions ref holds, as Base UI's: what the shell calls. */
export interface OverlayRootActions {
  /** Asks to close it (`imperative-action`). */
  close: () => void
  /**
   * Unmounts it now, its exit cut short, and reports the close complete
   * (each time it's called, as Base UI's).
   */
  unmount: () => void
}

/** The content of a root: its own, or a function of its active trigger's payload. */
export type OverlayRootChildren<Payload> =
  | React.ReactNode
  | ((context: { payload: Payload | undefined }) => React.ReactNode)

export interface OverlayRootOwnProps<Payload = unknown> {
  /** Whether it's open. Left out, it keeps its own (`defaultOpen`). */
  open?: boolean | undefined
  /** @default false */
  defaultOpen?: boolean | undefined
  /**
   * Told of every open change asked for, which `details.cancel()` stops:
   * nothing changes then, the transition it would skip included.
   */
  onOpenChange?:
    | ((open: boolean, details: OverlayOpenChangeDetails) => void)
    | undefined
  /**
   * Told once an open completes (its enter animations done) and once a
   * close does (its exit animations done, and it's unmounted).
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  actionsRef?: React.Ref<OverlayRootActions> | undefined
  /**
   * Its modality, as Base UI's popover's (`modalSettings` for its kind):
   * `true` locks the page's scroll and puts a backdrop over it.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether its triggers are disabled, every one of them, those rendered
   * outside it with its handle too (a menu root's `disabled`).
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Its popup's kind, for its layer's rules (an anchored one is never
   * modal; a covering one's backdrop covers the whole page, a context
   * menu's).
   * @default 'popover'
   */
  kind?: OverlayLayerKind | undefined
  /**
   * When a press outside closes it. Left out, as Base UI's popover takes a
   * mouse's press: on its `click` (`pointerdown` with `modal:
   * 'trap-focus'`, so the page's `aria-hidden` goes at once).
   */
  closeOnOutsidePress?: OutsidePressMode | undefined
  /**
   * Whether focus guards go around its popup. An anchor's popup (a
   * combobox's, whose focus stays in its input) has none, as Base UI's
   * combobox: Tab out of the input goes by the page's order.
   * @default true
   */
  focusGuards?: boolean | undefined
  /**
   * Whether focus moving out dismisses it. An anchor's popup whose member
   * closes it as its own anchor loses focus (a combobox's input, as Base
   * UI's) leaves it to the member.
   * @default true
   */
  focusOut?: boolean | undefined
  /**
   * What its modal backdrop is cut out around, read as it renders: a
   * combobox's input group, as Base UI's combobox cuts it out. Left out,
   * the trigger it's open from (else its anchor).
   */
  getCutout?: (() => Element | null) | undefined
  /**
   * What its menu tree holds beside its own elements (its popups, a nested
   * tree's too), what it exempts (a host input), and the presses its parts
   * claim: a press there isn't outside (the shell's, at a menu's root). A
   * claimed press's focus move still leaves it, as Base UI's dismissal has
   * it (`pressClaimed`).
   */
  treeElements?: OverlayTreeElements | undefined
  /**
   * The id of the trigger it's open from, as Base UI's popover's: with
   * `open`, a controlled popover's (a trigger's `id`).
   */
  triggerId?: string | null | undefined
  /** The id of the trigger it's open from at first, with `defaultOpen`. */
  defaultTriggerId?: string | null | undefined
  /**
   * Its handle (`createOverlayHandle`): triggers with the same handle open
   * it from anywhere, outside its React tree too, and the handle opens and
   * closes it imperatively.
   */
  handle?: OverlayHandle<Payload> | undefined
  /**
   * Its content, or a function of the payload of the trigger it's open
   * from (`payload` on `OverlayTrigger`).
   */
  children?: OverlayRootChildren<Payload>
  /** @default realClock */
  clock?: Clock | undefined
}

export interface OverlayRootState {
  readonly open: boolean
  /** On the page: open, or exiting. */
  readonly mounted: boolean
  readonly transitionStatus: TransitionStatus
  /** The transitions it skips, from its last open change (`data-instant`). */
  readonly instant: InstantType
  /** Why it last opened or closed, as asked; `null` once unmounted. */
  readonly openReason: string | null
  /**
   * How it opened, as its trigger noted (`setOpenMethod`) while it was
   * closed; `null` once closed.
   */
  readonly openMethod: LayerOpenType
  readonly modal: boolean | 'trap-focus'
  /** Whether its triggers are disabled (its `disabled`). */
  readonly disabled: boolean
  /** The popup element, whose animations its presence waits for. */
  readonly popupElement: HTMLElement | null
  /**
   * The positioner element (UI-771): what the layer measures a touch's
   * open against (`getPositioner`).
   */
  readonly positionerElement: HTMLElement | null
  /**
   * The element of the trigger the popup is open from (Base UI's
   * `activeTriggerElement`), which it's placed against by default: the
   * one an open change came from, or the active trigger's as it registers
   * (`useImplicitActiveTrigger`, `useTriggerDataForwarding`).
   */
  readonly triggerElement: Element | null
  /** The id of the trigger it's open from, its own (`activeTriggerId`). */
  readonly ownTriggerId: string | null
  /** Its `triggerId` prop, while given: it wins over its own. */
  readonly triggerIdProp: string | null | undefined
  /** The active trigger's payload, as it forwarded it. */
  readonly payload: unknown
  /** How many triggers it has, counted while open. */
  readonly triggerCount: number
  /**
   * What its layer gives its triggers (their keys, their focus guards),
   * while the root is mounted: published on the store, as Base UI's trigger
   * props are, for a trigger outside the root's tree.
   */
  readonly layerParts: OverlayTriggerLayerParts | undefined
  /**
   * An element outside the popup that keeps focus while it's open and
   * stands for its trigger when it has none (a suggestion menu's host, the
   * Anchored kind's): Tab out of the popup goes back to it or past it, and
   * a press on it isn't outside (`useOverlayAnchor`).
   */
  readonly anchorElement: Element | null
  /** The popup's id when it sets none of its own (`aria-controls`). */
  readonly floatingId: string | undefined
  /** Where focus moves as it opens: its popup's `initialFocus`. */
  readonly initialFocus: LayerInitialFocus<Node> | undefined
  /** Where focus returns once it closes: its popup's `finalFocus`. */
  readonly finalFocus: LayerFinalFocus<Node> | undefined
}

function activeTriggerIdOf(state: OverlayRootState): string | null {
  return state.triggerIdProp ?? state.ownTriggerId
}

const selectors = {
  open: (state: OverlayRootState) => state.open,
  mounted: (state: OverlayRootState) => state.mounted,
  transitionStatus: (state: OverlayRootState) => state.transitionStatus,
  instant: (state: OverlayRootState) => state.instant,
  openReason: (state: OverlayRootState) => state.openReason,
  openMethod: (state: OverlayRootState) => state.openMethod,
  modal: (state: OverlayRootState) => state.modal,
  disabled: (state: OverlayRootState) => state.disabled,
  popupElement: (state: OverlayRootState) => state.popupElement,
  positionerElement: (state: OverlayRootState) => state.positionerElement,
  triggerElement: (state: OverlayRootState) => state.triggerElement,
  triggerCount: (state: OverlayRootState) => state.triggerCount,
  layerParts: (state: OverlayRootState) => state.layerParts,
  /** The id of the trigger it's open from: its prop's, else its own. */
  activeTriggerId: activeTriggerIdOf,
  payload: (state: OverlayRootState) => state.payload,
  /** Whether it's open from the trigger `id`. */
  isOpenedByTrigger: (state: OverlayRootState, id: string) =>
    state.open && activeTriggerIdOf(state) === id,
  /** Whether it's mounted from the trigger `id`. */
  isMountedByTrigger: (state: OverlayRootState, id: string) =>
    state.mounted && activeTriggerIdOf(state) === id,
  /**
   * The popup's id for the trigger `id`'s `aria-controls`: while open from
   * it, or open from none with it the only trigger.
   */
  triggerPopupId: (state: OverlayRootState, id: string) =>
    state.open &&
    (activeTriggerIdOf(state) === id ||
      (activeTriggerIdOf(state) == null && state.triggerCount === 1))
      ? state.popupElement?.id || state.floatingId
      : undefined,
  anchorElement: (state: OverlayRootState) => state.anchorElement,
  /** The popup's id, its own or the root's (Base UI's `popupId`). */
  popupId: (state: OverlayRootState) =>
    state.popupElement?.id || state.floatingId,
  floatingId: (state: OverlayRootState) => state.floatingId,
  initialFocus: (state: OverlayRootState) => state.initialFocus,
  finalFocus: (state: OverlayRootState) => state.finalFocus,
}

/** What the root gives its store as it renders: its callbacks, its clock. */
interface OverlayRootStoreContext {
  onOpenChange: (open: boolean, details: OverlayOpenChangeDetails) => void
  onOpenChangeComplete: (open: boolean) => void
  unmount: () => void
  /** Whether `open` is its prop's, which a change asked for doesn't set. */
  controlled: boolean
  clock: Clock
  /**
   * The close asked for that went through, for where focus returns; none
   * once it opens again, so a close nobody asked for (a controlled `open`
   * set false) has none, as Base UI's focus manager has it.
   */
  closeCause: LayerCloseCause<Event> | undefined
  /**
   * The trigger it opened from, as it unmounted (its `triggerElement` goes
   * then), for focus to return to; none once it opens again.
   */
  exitTrigger: Element | null
  /**
   * Its triggers on the page, by id (Base UI's trigger map): a press on one
   * isn't outside the popup.
   */
  readonly triggers: Map<string, Element>
  /** Its popup's layer, while the root renders it. */
  layer: DomLayer | null
  /**
   * The physical side its positioner placed the popup on last (`top`,
   * `right`, `bottom`, `left`, Base UI's placement's), for the hover's safe
   * polygon; `null` while no positioner is placing it.
   */
  placedSide: PhysicalSide | null
}

const NOOP = () => {}

/**
 * A popover root's state, as Base UI's popover store holds it, one field
 * per selector (`store.useState('mounted')`), so a part renders only for
 * what it reads. The root writes what it renders (its presence, its
 * `modal`) from its layout effects; open changes asked for come through
 * `requestOpenChange`.
 */
export class OverlayRootStore extends ReactStore<
  OverlayRootState,
  OverlayRootStoreContext,
  typeof selectors
> {
  readonly actions: OverlayRootActions
  /**
   * Its triggers' hover open (UI-773), once a trigger that opens on hover
   * has mounted (`ensureHover`); `null` while none has.
   */
  hover: HoverOpenController<Element> | null = null

  constructor(
    open: boolean,
    modal: boolean | 'trap-focus',
    floatingId?: string,
    triggerId: { own: string | null; prop: string | null | undefined } = {
      own: null,
      prop: undefined,
    },
  ) {
    super(
      {
        open,
        ...initialPresence(open),
        instant: undefined,
        openReason: null,
        openMethod: null,
        modal,
        disabled: false,
        popupElement: null,
        positionerElement: null,
        triggerElement: null,
        ownTriggerId: triggerId.own,
        triggerIdProp: triggerId.prop,
        payload: undefined,
        triggerCount: 0,
        layerParts: undefined,
        anchorElement: null,
        floatingId,
        initialFocus: undefined,
        finalFocus: undefined,
      },
      {
        onOpenChange: NOOP,
        onOpenChangeComplete: NOOP,
        unmount: NOOP,
        controlled: false,
        clock: realClock,
        closeCause: undefined,
        exitTrigger: null,
        triggers: new Map(),
        layer: null,
        placedSide: null,
      },
      selectors,
    )
    this.actions = {
      close: () => {
        this.requestOpenChange(false, REASONS.imperativeAction)
      },
      unmount: () => this.context.unmount(),
    }
  }

  /**
   * Asks for an open change (a trigger's press, a dismissal): the consumer's
   * `onOpenChange` hears it first, and can cancel it. Not canceled, it sets
   * why it changed and the transitions it skips, and the open state unless
   * the prop controls it.
   */
  requestOpenChange(
    open: boolean,
    reason: string,
    event?: Event,
    trigger?: Element,
  ): OverlayOpenChangeDetails {
    const details = createChangeEventDetails(reason, event, trigger)
    // Open, asked to open from another trigger: still a change to tell
    if (
      open &&
      this.state.open &&
      trigger &&
      trigger !== this.state.triggerElement
    ) {
      markTriggerMove(details)
    }
    this.context.onOpenChange(open, details)
    if (details.isCanceled) return details
    this.context.closeCause = open ? undefined : { reason, event }
    const hover = reason === REASONS.triggerHover
    this.hover?.send({
      type: 'open.change',
      open,
      wasOpen: this.state.open,
      reason,
      eventType: event?.type,
    })
    // The trigger it's open from now, as Base UI's `createPopupOpenState`
    // has it: a close from none keeps it, for its exit and focus's return
    const triggerId = trigger?.id ?? null
    const moves = Boolean(triggerId) || open
    const changes: Pick<
      OverlayRootState,
      | 'ownTriggerId'
      | 'triggerElement'
      | 'openReason'
      | 'instant'
      | 'openMethod'
    > = {
      ownTriggerId: moves ? triggerId : this.state.ownTriggerId,
      triggerElement: moves ? (trigger ?? null) : this.state.triggerElement,
      openReason: reason,
      instant: instantTypeFor(open, reason, event),
      // A hover's open moves no focus and has no modal effects; any other
      // reason's open of a hover's one takes them back (a press on its
      // trigger, or another), as Base UI's popover follows its latest open
      // reason. Its open method is unknown then, as Base UI's, noted only
      // while closed
      openMethod:
        open && hover
          ? 'hover'
          : open && this.state.openMethod === 'hover'
            ? null
            : this.state.openMethod,
    }
    const apply = () => {
      if (this.context.controlled) this.update(changes)
      // oxlint-disable-next-line bazza/no-raw-controlled-state -- the popover root's own `open` while no prop controls it, as Base UI's popover store keeps it: not a listbox store's controlled cell (the menu's open stays its store's)
      else this.update({ ...changes, open })
    }
    // A hover's change renders at once, as Base UI's popover store has it
    if (hover) flushSync(apply)
    else apply()
    return details
  }

  /**
   * `requestOpenChange` for a layer's dismissal, answered as the layer
   * takes it: canceled, waiting on its controlled `open`, or applied.
   */
  requestDismissal(
    reason: string,
    event: Event,
    trigger?: Element,
  ): OpenRequestResult {
    const details = this.requestOpenChange(false, reason, event, trigger)
    if (details.isCanceled) return 'canceled'
    return this.context.controlled ? 'controlled' : 'applied'
  }

  /**
   * Its triggers' hover open, made the first time a trigger asks: its
   * timers on the root's clock, the popup's side and rects from its
   * positioner (Base UI's floating element), its open changes asked of
   * the root (`trigger-hover`).
   */
  ensureHover(): HoverOpenController<Element> {
    this.hover ??= new HoverOpenController<Element>({
      clock: this.context.clock,
      onOpenChange: (open, event, trigger) => {
        this.requestOpenChange(
          open,
          REASONS.triggerHover,
          event as Event,
          trigger,
        )
      },
      isOpen: () => this.state.open,
      isClosing: () => this.state.transitionStatus === 'ending',
      activeTrigger: () => this.state.triggerElement,
      side: () => this.context.placedSide,
      rects: () => {
        const trigger = this.state.triggerElement
        const floating = this.#floating()
        if (!trigger || !floating) return null
        return {
          trigger: trigger.getBoundingClientRect(),
          popup: floating.getBoundingClientRect(),
        }
      },
      hasOpenChild: () => this.context.layer?.hasNestedOpen() ?? false,
      listen: (onMove) => {
        const doc = (this.state.triggerElement ?? this.#floating())
          ?.ownerDocument
        if (!doc) return () => {}
        const listener = (event: MouseEvent) => {
          onMove({
            type: 'move',
            point: { x: event.clientX, y: event.clientY },
            over: this.pointerOver(event.target),
          })
        }
        doc.addEventListener('mousemove', listener)
        return () => doc.removeEventListener('mousemove', listener)
      },
    })
    return this.hover
  }

  /** Its popup's floating element, as Base UI's: its positioner. */
  #floating(): HTMLElement | null {
    return this.state.positionerElement ?? this.state.popupElement
  }

  /** What `target` is in, for the safe polygon: the popup, its trigger. */
  pointerOver(target: EventTarget | null): 'popup' | 'trigger' | null {
    if (!isNode(target)) return null
    if (this.#floating()?.contains(target)) return 'popup'
    if (this.state.triggerElement?.contains(target)) return 'trigger'
    return null
  }

  /** Whether `target` is in one of the popup's triggers. */
  inTrigger(target: EventTarget | null): boolean {
    if (!isNode(target)) return false
    for (const trigger of this.context.triggers.values()) {
      if (trigger.contains(target)) return true
    }
    return false
  }

  /** Notes how the popup is opening: only while it's closed, as Base UI's. */
  setOpenMethod(method: LayerOpenType): void {
    if (!this.state.open) this.set('openMethod', method)
  }

  /** The popup element's ref callback. */
  readonly setPopupElement = (element: HTMLElement | null): void => {
    if (this.state.popupElement !== element) this.set('popupElement', element)
  }

  /** The positioner element's ref callback. */
  readonly setPositionerElement = (element: HTMLElement | null): void => {
    if (this.state.positionerElement !== element) {
      this.set('positionerElement', element)
    }
  }

  /** The anchor element's ref callback (`useOverlayAnchor`). */
  readonly setAnchorElement = (element: Element | null): void => {
    if (this.state.anchorElement !== element) {
      this.set('anchorElement', element)
    }
  }

  /** Notes the trigger the popup opens from (`null`: none). */
  setTriggerElement(element: Element | null): void {
    if (this.state.triggerElement !== element) {
      this.set('triggerElement', element)
    }
  }
}

const OverlayRootContext = React.createContext<OverlayRootStore | null>(null)

if (process.env.NODE_ENV !== 'production') {
  OverlayRootContext.displayName = 'OverlayRootContext'
}

/** The store of the popover root a part renders in, if it's in one. */
export function useMaybeOverlayRoot(): OverlayRootStore | null {
  return React.useContext(OverlayRootContext)
}

/** The store of the popover root a part renders in. */
export function useOverlayRoot(): OverlayRootStore {
  const store = React.useContext(OverlayRootContext)
  if (!store) {
    throw new Error('A popover part must be used within its overlay root')
  }
  return store
}

/**
 * Whether the popover root a part renders in is open from the trigger with
 * `id` (its active trigger).
 */
export function useOverlayOpenedByTrigger(id: string): boolean {
  return useOverlayRoot().useState('isOpenedByTrigger', id)
}

/** What the root's layer gives its triggers: their keys, their guards. */
export type OverlayTriggerLayerParts = Pick<
  OverlayLayerParts,
  'triggerProps' | 'outerGuards'
>

/** What the root's layer gives its parts to render (`useLayer`'s). */
export interface OverlayLayerParts {
  readonly layer: DomLayer
  readonly triggerProps: LayerTriggerProps
  readonly anchorProps: LayerAnchorProps
  readonly popupProps: LayerPopupProps
  readonly focusGuards: {
    readonly start: LayerFocusGuardProps
    readonly end: LayerFocusGuardProps
  } | null
  /** The focus guards outside the popup, while it doesn't trap focus. */
  readonly outerGuards: LayerOuterGuards | null
  /** The internal backdrop's, while one is in force (`modal`), else `null`. */
  readonly backdropProps: LayerBackdropProps | null
}

const OverlayLayerContext = React.createContext<OverlayLayerParts | null>(null)

if (process.env.NODE_ENV !== 'production') {
  OverlayLayerContext.displayName = 'OverlayLayerContext'
}

/** The layer of the popover root a part renders in. */
export function useOverlayLayer(): OverlayLayerParts {
  const parts = React.useContext(OverlayLayerContext)
  if (!parts) {
    throw new Error('A popover part must be used within its overlay root')
  }
  return parts
}

/**
 * The props of an element outside the popup that keeps focus while it's
 * open and stands for its trigger when there's none (a suggestion menu's
 * host): its keys reach the layer first, Tab out of the popup goes back to
 * it (Shift+Tab) or past it (Tab), and a press on it isn't outside. Base
 * UI's popover with no trigger leaves Shift+Tab out of it on its guard.
 */
export function useOverlayAnchor(): {
  ref: (element: Element | null) => void
  onKeyDown: LayerAnchorProps['onKeyDown']
} {
  const store = useOverlayRoot()
  const { anchorProps } = useOverlayLayer()
  return { ref: store.setAnchorElement, onKeyDown: anchorProps.onKeyDown }
}

/** Every animation of an element, as the DOM has them, flushed as React's. */
export const domAnimations: AnimationsEnvironment<Element> = {
  animations(element) {
    if (
      typeof element.getAnimations !== 'function' ||
      (globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean })
        .BASE_UI_ANIMATIONS_DISABLED
    ) {
      return null
    }
    return element.getAnimations()
  },
  hasAttribute: (element, name) => element.hasAttribute(name),
  observeAttribute(element, name, onChange) {
    const View = element.ownerDocument.defaultView
    if (!View) return () => {}
    const observer = new View.MutationObserver(onChange)
    observer.observe(element, { attributes: true, attributeFilter: [name] })
    return () => observer.disconnect()
  },
  flush: (run) => flushSync(run),
}

/**
 * A popover's root, as Base UI's `Popover.Root` is to its parts: its open
 * state (its `open` prop's, else its own), its presence, its actions, how
 * and why it opened, and the transitions it skips, in its store.
 *
 * - **Presence:** it mounts as it opens, `starting` for a frame (the popup
 *   renders `data-starting-style`, its transitions off); closed, it stays
 *   mounted, `ending` (`data-ending-style`), until its popup's animations
 *   finish, then unmounts in a synchronous render and reports the close
 *   complete. The popup reports an open complete (`usePopupOpenComplete`).
 *   With no popup element as it closes, a close never completes, as Base
 *   UI's.
 * - **Instant:** each open change asked for that isn't canceled sets the
 *   transitions it skips (`instantTypeFor`).
 */
export function OverlayRoot<Payload = unknown>(
  props: OverlayRootOwnProps<Payload>,
) {
  const {
    open: openProp,
    defaultOpen = false,
    triggerId: triggerIdProp,
    defaultTriggerId = null,
    handle,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = false,
    disabled = false,
    kind = 'popover',
    closeOnOutsidePress = modal === 'trap-focus' ? 'pointerdown' : 'click',
    focusGuards = true,
    focusOut = true,
    getCutout,
    treeElements,
    children,
    clock = realClock,
  } = props
  const floatingId = React.useId()
  const [store] = React.useState(
    () =>
      new OverlayRootStore(openProp ?? defaultOpen, modal, floatingId, {
        own: defaultTriggerId,
        prop: triggerIdProp,
      }),
  )
  // oxlint-disable-next-line bazza/no-raw-controlled-state -- the popover root syncs its `open` prop as Base UI's popover root does: no listbox store cell is behind it
  store.useControlledProp('open', openProp)
  store.useControlledProp('triggerIdProp', triggerIdProp)
  store.useContextCallback('onOpenChange', onOpenChange)
  store.useContextCallback('onOpenChangeComplete', onOpenChangeComplete)
  store.context.controlled = openProp !== undefined
  store.context.clock = clock
  const open = store.useState('open')

  const [presence, setPresence] = React.useState(() => initialPresence(open))
  // Base UI's `useTransitionStatus`: set while rendering
  const nextPresence = presenceFor(presence, open)
  if (nextPresence !== presence) setPresence(nextPresence)
  const { mounted, transitionStatus } = nextPresence
  store.useSyncedValues({ mounted, transitionStatus, modal, disabled })

  // A frame after it opens, it has no transition: its starting style goes
  useIsoLayoutEffect(() => {
    if (!open) return undefined
    const frame = clock.requestFrame(() => {
      setPresence(withoutTransition)
    })
    return () => clock.cancelFrame(frame)
  }, [open, clock])

  // How it opened lasts while it's open
  useIsoLayoutEffect(() => {
    if (!open) store.set('openMethod', null)
  }, [open, store])

  // As it opens: no close cause, no trigger it exited from
  useIsoLayoutEffect(() => {
    if (!open) return
    store.context.closeCause = undefined
    store.context.exitTrigger = null
  }, [open, store])
  // Its active trigger in step with its triggers (the only one claimed,
  // as Base UI's root has it), before its layer opens, which reads it
  useImplicitActiveTrigger(store)
  const payload = store.useState('payload') as Payload | undefined

  const parts = useOverlayLayerWiring(
    store,
    open,
    kind,
    modal,
    closeOnOutsidePress,
    focusGuards,
    focusOut,
    getCutout,
    treeElements,
  )

  const unmount = useStableCallback(() => {
    setPresence(unmounted)
    // The trigger it opened from goes as it unmounts, as Base UI's; focus
    // returns to it still
    store.context.exitTrigger = store.state.triggerElement
    store.update({
      mounted: false,
      transitionStatus: undefined,
      openReason: null,
      triggerElement: null,
      ownTriggerId: null,
    })
    store.hover?.send({ type: 'exit.complete' })
    store.context.onOpenChangeComplete(false)
    // Focus returns now (`finalFocus`), and the backdrop goes
    parts.onExitComplete()
  })
  store.context.unmount = unmount

  // Closed and still mounted: unmount once its exit animations finish. Its
  // popup is read as this starts, as Base UI's root reads its popup's ref
  React.useEffect(() => {
    const popup = store.state.popupElement
    if (!mounted || open || !popup) return undefined
    return whenAnimationsFinish(
      domAnimations,
      clock,
      popup,
      { afterStartingStyle: false },
      unmount,
    )
  }, [mounted, open, clock, store, unmount])

  React.useImperativeHandle(actionsRef, () => store.actions, [store])
  // Its triggers', inside its tree or not: what they use alone, so the
  // rest changing doesn't render them, and gone once it unmounts
  const { triggerProps, outerGuards } = parts.value
  const triggerParts = React.useMemo<OverlayTriggerLayerParts>(
    () => ({ triggerProps, outerGuards }),
    [triggerProps, outerGuards],
  )
  store.useSyncedValue('layerParts', triggerParts)
  useIsoLayoutEffect(() => () => store.set('layerParts', undefined), [store])

  // Its hover open's timers and listeners go with it
  React.useEffect(() => () => store.hover?.dispose(), [store])

  return (
    <OverlayRootContext.Provider value={store}>
      <OverlayLayerContext.Provider value={parts.value}>
        {handle && (
          <OverlayHandleAttachment
            handle={handle as OverlayHandle<unknown>}
            store={store}
          />
        )}
        {typeof children === 'function' ? children({ payload }) : children}
      </OverlayLayerContext.Provider>
    </OverlayRootContext.Provider>
  )
}

/**
 * The root's popup layer (`useLayer`), as Base UI's popover root's dismissal
 * and its popup's focus manager: open once its popup element is on the page
 * (it reads its document as it opens), with its kind's modal effects for
 * `modal` (`modalSettings`), what it holds (its triggers, its positioner,
 * its popup), its popup's `initialFocus` and `finalFocus`, and how it
 * opened; a dismissal asks the root to close (`requestDismissal`). It
 * measures its elements again in each commit the positioner or the popup
 * element changes in (`useLayer` does, on each render while open).
 */
function useOverlayLayerWiring(
  store: OverlayRootStore,
  open: boolean,
  kind: OverlayLayerKind,
  modal: boolean | 'trap-focus',
  closeOnOutsidePress: OutsidePressMode,
  withFocusGuards: boolean,
  focusOut: boolean,
  getCutout: (() => Element | null) | undefined,
  treeElements: OverlayTreeElements | undefined,
) {
  const cutout = useValueAsRef(getCutout)
  // The menu tree's, read when the layer asks
  const tree = useValueAsRef(treeElements)
  // Its triggers are the tree's own, those outside the tree too (a handle's
  // detached ones): a press on one isn't outside the menu, for the member
  // root's and its submenus' outside-press bookkeeping either
  const adopt = treeElements?.adopt
  useIsoLayoutEffect(
    () =>
      adopt?.((target) => {
        for (const trigger of store.context.triggers.values()) {
          if (trigger.contains(target)) return true
        }
        return false
      }),
    [adopt, store],
  )
  const popupElement = store.useState('popupElement')
  // Shown by its presence: open or exiting, not closed and kept mounted
  const presenceMounted = store.useState('mounted')
  // Read for `measure()`: a positioner mounted late renders the root again
  store.useState('positionerElement')
  const openMethod = store.useState('openMethod')
  const initialFocus = store.useState('initialFocus')
  const finalFocus = store.useState('finalFocus')
  const settings = React.useMemo(
    () => modalSettings(kind, modal),
    [kind, modal],
  )
  const {
    layer,
    triggerProps,
    anchorProps,
    popupProps,
    focusGuards,
    outerGuards,
    backdropProps,
    onExitComplete,
  } = useLayer({
    ...settings,
    outsidePress: closeOnOutsidePress,
    focusGuards: withFocusGuards,
    focusOut,
    open: open && popupElement !== null,
    mounted: popupElement !== null,
    shown: presenceMounted && popupElement !== null,
    openType: openMethod,
    initialFocus,
    finalFocus,
    contains: (target) => {
      const {
        positionerElement,
        popupElement: popup,
        anchorElement,
      } = store.state
      if (
        positionerElement?.contains(target) ||
        popup?.contains(target) ||
        anchorElement?.contains(target)
      ) {
        return true
      }
      for (const trigger of store.context.triggers.values()) {
        if (trigger.contains(target)) return true
      }
      return tree.current?.contains(target) ?? false
    },
    // The tree's popups: focus leaving one leaves as from the popup
    containsPopups: (target) => tree.current?.contains(target) ?? false,
    isExempt: (target) => tree.current?.isExempt(target) ?? false,
    claimed: (event) => tree.current?.claimed(event) ?? false,
    getPopup: () => store.state.popupElement,
    getPositioner: () => store.state.positionerElement,
    getTrigger: () =>
      store.state.triggerElement ??
      store.state.anchorElement ??
      store.context.exitTrigger,
    getCutout: getCutout ? () => cutout.current?.() ?? null : undefined,
    getCloseCause: () => store.context.closeCause,
    onDismiss: (dismissal) =>
      store.requestDismissal(
        dismissal.reason,
        dismissal.event,
        isHTMLElement(dismissal.trigger) ? dismissal.trigger : undefined,
      ),
  })
  store.context.layer = layer
  // The trigger it's open from moving while it stays open: Base UI's focus
  // manager runs its return again for its new trigger
  const triggerElement = store.useState('triggerElement')
  const committed = React.useRef<{ open: boolean; trigger: Element | null }>({
    open: false,
    trigger: null,
  })
  useIsoLayoutEffect(() => {
    const before = committed.current
    const isOpen = open && popupElement !== null
    committed.current = { open: isOpen, trigger: triggerElement }
    if (
      before.open &&
      isOpen &&
      before.trigger &&
      triggerElement &&
      before.trigger !== triggerElement
    ) {
      layer.triggerChanged(before.trigger)
    }
  }, [layer, open, popupElement, triggerElement])
  // The same backdrop props while what they render is the same
  const backdropInert = backdropProps?.inert
  const backdropClip = backdropProps?.style.clipPath
  const hasBackdrop = backdropProps !== null
  // biome-ignore lint/correctness/useExhaustiveDependencies: the props stand for what they render
  const backdrop = React.useMemo(
    () => backdropProps,
    [hasBackdrop, backdropInert, backdropClip],
  )
  const value = React.useMemo<OverlayLayerParts>(
    () => ({
      layer,
      triggerProps,
      anchorProps,
      popupProps,
      focusGuards,
      outerGuards,
      backdropProps: backdrop,
    }),
    [
      layer,
      triggerProps,
      anchorProps,
      popupProps,
      focusGuards,
      outerGuards,
      backdrop,
    ],
  )
  return { value, onExitComplete }
}

/**
 * Attaches a root's store to its handle for as long as it's mounted, as
 * Base UI's `PopupHandleAttachment`: rendered first, its layout effect runs
 * before the root's other children's, which may call the handle in its
 * first commit.
 */
function OverlayHandleAttachment(props: {
  handle: OverlayHandle<unknown>
  store: OverlayRootStore
}): null {
  const { handle, store } = props
  useIsoLayoutEffect(() => handle.attachStore(store), [handle, store])
  return null
}

/**
 * Reports its root's open complete once the popup's starting style has
 * gone and its enter animations finished, as Base UI's popover popup does
 * from its own effect: each time the popup part mounts while open, or its
 * root opens, not when its element changes (a `render` swapped while open).
 * The popup part calls it, with its element on the root (`setPopupElement`).
 */
export function usePopupOpenComplete(store: OverlayRootStore): void {
  const open = store.useState('open')
  React.useEffect(() => {
    const popup = store.state.popupElement
    if (!open || !popup) return undefined
    return whenAnimationsFinish(
      domAnimations,
      store.context.clock,
      popup,
      { afterStartingStyle: true },
      () => store.context.onOpenChangeComplete(true),
    )
  }, [open, store])
}

/** What a popup part takes of its root's state: Base UI's popup attributes. */
export interface PresenceAttributes {
  'data-open'?: ''
  'data-closed'?: ''
  'data-starting-style'?: ''
  'data-ending-style'?: ''
  'data-instant'?: string
  /** Its transitions off while it's `starting`, as Base UI's. */
  style?: React.CSSProperties
}

/**
 * The attributes a popup renders for its root's state, as Base UI's popover
 * popup does: `data-open` or `data-closed`, `data-starting-style` or
 * `data-ending-style`, `data-instant` (its value), and `transition: none`
 * while `starting`.
 */
export function presenceAttributes(
  state: Pick<OverlayRootState, 'open' | 'transitionStatus' | 'instant'>,
): PresenceAttributes {
  const attributes: PresenceAttributes = state.open
    ? { 'data-open': '' }
    : { 'data-closed': '' }
  if (state.transitionStatus === 'starting') {
    attributes['data-starting-style'] = ''
    attributes.style = { transition: 'none' }
  } else if (state.transitionStatus === 'ending') {
    attributes['data-ending-style'] = ''
  }
  if (state.instant) attributes['data-instant'] = state.instant
  return attributes
}
