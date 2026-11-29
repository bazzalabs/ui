'use client'

import { ReactStore } from '@base-ui/utils/store'
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useStableCallback } from '@base-ui/utils/useStableCallback'
import {
  type AnimationsEnvironment,
  type ChangeEventDetails,
  type Clock,
  createChangeEventDetails,
  type InstantType,
  initialPresence,
  instantTypeFor,
  type LayerOpenType,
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
import type { OverlayKind } from './overlay-shell.js'

// ============================================================================
// Our own popover root (UI-699): open and mounted state, presence (the
// starting and ending styles, the wait for animations), the actions, how it
// opened and why, and the transitions it skips, as Base UI's popover root
// has them. Unwired: the parts that read it (portal, positioner, trigger,
// popup) come in UI-771 and UI-772, and the members switch from UI-774.
// ============================================================================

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

export interface OverlayRootOwnProps {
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
  /** Its modality, for the parts that apply it (UI-772). @default false */
  modal?: boolean | 'trap-focus' | undefined
  children?: React.ReactNode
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
  /** The popup element, whose animations its presence waits for. */
  readonly popupElement: HTMLElement | null
  /**
   * The positioner element (UI-771): what the layer measures a touch's
   * open against (`getPositioner`).
   */
  readonly positionerElement: HTMLElement | null
  /**
   * The trigger the popup opened from, which it's placed against by
   * default (the trigger notes itself as it opens it, UI-772).
   */
  readonly triggerElement: Element | null
}

const selectors = {
  open: (state: OverlayRootState) => state.open,
  mounted: (state: OverlayRootState) => state.mounted,
  transitionStatus: (state: OverlayRootState) => state.transitionStatus,
  instant: (state: OverlayRootState) => state.instant,
  openReason: (state: OverlayRootState) => state.openReason,
  openMethod: (state: OverlayRootState) => state.openMethod,
  modal: (state: OverlayRootState) => state.modal,
  popupElement: (state: OverlayRootState) => state.popupElement,
  positionerElement: (state: OverlayRootState) => state.positionerElement,
  triggerElement: (state: OverlayRootState) => state.triggerElement,
}

/** What the root gives its store as it renders: its callbacks, its clock. */
interface OverlayRootStoreContext {
  onOpenChange: (open: boolean, details: OverlayOpenChangeDetails) => void
  onOpenChangeComplete: (open: boolean) => void
  unmount: () => void
  /** Whether `open` is its prop's, which a change asked for doesn't set. */
  controlled: boolean
  clock: Clock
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

  constructor(open: boolean, modal: boolean | 'trap-focus') {
    super(
      {
        open,
        ...initialPresence(open),
        instant: undefined,
        openReason: null,
        openMethod: null,
        modal,
        popupElement: null,
        positionerElement: null,
        triggerElement: null,
      },
      {
        onOpenChange: NOOP,
        onOpenChangeComplete: NOOP,
        unmount: NOOP,
        controlled: false,
        clock: realClock,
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
    this.context.onOpenChange(open, details)
    if (details.isCanceled) return details
    const changes = {
      openReason: reason,
      instant: instantTypeFor(open, reason, event),
    }
    if (this.context.controlled) this.update(changes)
    // oxlint-disable-next-line bazza/no-raw-controlled-state -- the popover root's own `open` while no prop controls it, as Base UI's popover store keeps it: not a listbox store's controlled cell (the menu's open stays its store's)
    else this.update({ ...changes, open })
    return details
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

  /** Notes the trigger the popup opens from (`null`: none). */
  setTriggerElement(element: Element | null): void {
    if (this.state.triggerElement !== element) {
      this.set('triggerElement', element)
    }
  }
}

const OverlayRootContext = React.createContext<OverlayRootStore | null>(null)

/** The store of the popover root a part renders in. */
export function useOverlayRoot(): OverlayRootStore {
  const store = React.useContext(OverlayRootContext)
  if (!store) {
    throw new Error('A popover part must be used within its overlay root')
  }
  return store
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
export function OverlayRoot(props: OverlayRootOwnProps) {
  const {
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = false,
    children,
    clock = realClock,
  } = props
  const [store] = React.useState(
    () => new OverlayRootStore(openProp ?? defaultOpen, modal),
  )
  // oxlint-disable-next-line bazza/no-raw-controlled-state -- the popover root syncs its `open` prop as Base UI's popover root does: no listbox store cell is behind it
  store.useControlledProp('open', openProp)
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
  store.useSyncedValues({ mounted, transitionStatus, modal })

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

  const unmount = useStableCallback(() => {
    setPresence(unmounted)
    store.update({
      mounted: false,
      transitionStatus: undefined,
      openReason: null,
    })
    store.context.onOpenChangeComplete(false)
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

  return (
    <OverlayRootContext.Provider value={store}>
      {children}
    </OverlayRootContext.Provider>
  )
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

/**
 * An overlay kind on our own root, its `Root` typed with the root's own
 * props. The shell's `OverlayKind` is typed for Base UI's popover root
 * (its function `children`, `handle`, `triggerId`), which `OverlayRoot`
 * doesn't take: UI-774 retypes the shell to this as the members switch,
 * once Kian decides those props' fate (decision 1). Editing the shell here
 * would change `dist`, whose source maps hold its source.
 */
export interface LayerOverlayKind {
  readonly name: OverlayKind['name']
  readonly Root: React.ComponentType<OverlayRootOwnProps>
  /** Its modality, when the kind fixes it. */
  readonly modal?: false
}

/**
 * A menu opened from a trigger, on our own root: the kind the members move
 * to from UI-774, Base UI's `POPOVER` until then.
 */
export const LAYER_POPOVER: LayerOverlayKind = {
  name: 'popover',
  Root: OverlayRoot,
}

/** A menu at a point the member gives, never modal, on our own root. */
export const LAYER_ANCHORED: LayerOverlayKind = {
  name: 'anchored',
  Root: OverlayRoot,
  modal: false,
}
