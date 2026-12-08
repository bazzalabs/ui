'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useMergedRefs } from '@base-ui/utils/useMergedRefs'
import { useValueAsRef } from '@base-ui/utils/useValueAsRef'
import type { TransitionStatus } from '@bazza-ui/menu-core'
import * as React from 'react'
import { isNode } from '../layer/dom-environment.js'
import {
  OverlayBackdrop,
  type OverlayBackdropProps,
  type OverlayBackdropState,
} from './overlay-backdrop.js'
import {
  OverlayPopupPart,
  type OverlayPopupPartProps,
  type PopupStateAttributes,
} from './overlay-popup-part.js'
import { OverlayPortal, type OverlayPortalProps } from './overlay-portal.js'
import {
  OverlayRoot,
  type OverlayRootOwnProps,
  type OverlayRootStore,
  useOverlayLayer,
  useOverlayRoot,
} from './overlay-root.js'
import type { OverlayKind } from './overlay-shell.js'
import type { OverlayTriggerState } from './overlay-trigger.js'
import {
  OverlayTriggerPart,
  type OverlayTriggerPartProps,
} from './overlay-trigger-part.js'

// ============================================================================
// Our own dialog (UI-700), as Base UI's `Dialog`: our root on a `dialog`
// layer (modal by default: focus trapped, the page hidden, its scroll
// locked, an uncut backdrop over it, rendered by the portal as Base UI's
// internal backdrop is), a popup placed by no positioner, and dialogs
// nested in it counted, as Base UI's (`data-nested`,
// `data-nested-dialog-open`, `--nested-dialogs`; a nested one's backdrop
// part hidden; a press outside one with a dialog open in it is the nested
// one's alone). It imports neither the positioner nor the hover open.
// Unwired: CommandMenu switches in UI-801.
// ============================================================================

/** What a dialog nested in another tells it as it opens and closes. */
interface DialogParent {
  /**
   * How many dialogs `child` opens in it, itself and those open in it,
   * chained; `0` as it closes.
   */
  onNestedDialogOpen: (child: object, count: number) => void
}

const DialogParentContext =
  /* @__PURE__ */ React.createContext<DialogParent | null>(null)

/** What a dialog's parts read of its nesting. */
interface OverlayDialogContextValue {
  /** Whether it's in another dialog of ours (Base UI's `nested`). */
  readonly nested: boolean
  /** How many dialogs are open in it, chained. */
  readonly nestedOpenDialogs: number
  /** Its backdrop part's element, there or gone. */
  readonly setBackdropPart: (element: HTMLElement | null) => void
  /** Its modal backdrop's element, there or gone. */
  readonly setModalBackdrop: (element: HTMLElement | null) => void
}

const OverlayDialogContext =
  /* @__PURE__ */ React.createContext<OverlayDialogContextValue | null>(null)

if (process.env.NODE_ENV !== 'production') {
  DialogParentContext.displayName = 'DialogParentContext'
  OverlayDialogContext.displayName = 'OverlayDialogContext'
}

/** The nesting of the dialog a part renders in. */
function useOverlayDialog(): OverlayDialogContextValue {
  const context = React.useContext(OverlayDialogContext)
  if (!context) {
    throw new Error('A dialog part must be used within its dialog root')
  }
  return context
}

/** What a press is on: its composed path's first, else its target. */
function pressTarget(event: Event): EventTarget | null {
  return event.composedPath?.()[0] ?? event.target
}

/** Whether `target` is a portal's own element, Base UI's or ours. */
function isPortal(target: Element): boolean {
  return (
    target.hasAttribute('data-base-ui-portal') ||
    target.hasAttribute('data-layer-portal')
  )
}

/**
 * A dialog's root, as Base UI's `Dialog.Root`: our root (`OverlayRoot`) on
 * a `dialog` layer, modal by default. A press outside closes it on its
 * `click` while a backdrop takes it (the modal one, or its backdrop part),
 * else a mouse's as it goes down with `modal: 'trap-focus'` (so the page's
 * `aria-hidden` goes at once), as Base UI's. It takes a press outside only
 * while no dialog is open in it, and, modal, only one on its own backdrop
 * (its modal one or its part) or on an element holding its popup but a
 * portal, as Base UI's: a press on another dialog's backdrop is that
 * dialog's. It counts the dialogs open in it, and tells the dialog it's
 * nested in of its own.
 */
export function OverlayDialogRoot<Payload = unknown>(
  props: OverlayRootOwnProps<Payload>,
) {
  const { children, closeOnOutsidePress, modal = true, ...rest } = props
  const parent = React.useContext(DialogParentContext)
  const [nestedOpenDialogs, setNestedOpenDialogs] = React.useState(0)
  // The last report stands, as Base UI's: a nested dialog closing clears
  // the count, a sibling still open or not
  const own = React.useMemo<DialogParent>(
    () => ({
      onNestedDialogOpen(_child, count) {
        setNestedOpenDialogs(count)
      },
    }),
    [],
  )
  const nestedOpen = useValueAsRef(nestedOpenDialogs)
  const modalNow = useValueAsRef(modal)
  // Its backdrops' and its popup's elements, read as a press decides
  const elements = React.useRef<{
    part: HTMLElement | null
    modal: HTMLElement | null
    store: OverlayRootStore | null
  }>({ part: null, modal: null, store: null })
  const [backdropPart, setBackdropPartShown] = React.useState(false)
  const setBackdropPart = React.useCallback((element: HTMLElement | null) => {
    elements.current.part = element
    setBackdropPartShown(element !== null)
  }, [])
  const setModalBackdrop = React.useCallback((element: HTMLElement | null) => {
    elements.current.modal = element
  }, [])
  const dismissesOutside = React.useCallback(
    (event: Event) => {
      if (nestedOpen.current !== 0) return false
      if (!modalNow.current) return true
      const { part, modal: internal, store } = elements.current
      if (!part && !internal) return true
      const target = pressTarget(event)
      if (target === part || target === internal) return true
      const popup = store?.state.popupElement
      return (
        isNode(target) &&
        target.nodeType === Node.ELEMENT_NODE &&
        popup != null &&
        target.contains(popup) &&
        !isPortal(target as Element)
      )
    },
    [nestedOpen, modalNow],
  )
  // A press on its backdrop part is decided by its click, as Base UI's
  // dialog decides it, whatever the member's outside press: its
  // `pointerdown` is the part's (CommandMenu's closes the menu on it,
  // unless the consumer's handler skips it)
  const decidedByClick = React.useCallback(
    (target: Node) => elements.current.part?.contains(target) ?? false,
    [],
  )
  const outsidePress =
    closeOnOutsidePress ??
    (modal === 'trap-focus' && !backdropPart ? 'sloppy' : 'click')
  const value = React.useMemo(
    () => ({ own, setBackdropPart, setModalBackdrop, elements }),
    [own, setBackdropPart, setModalBackdrop],
  )
  return (
    <OverlayRoot
      {...rest}
      kind="dialog"
      modal={modal}
      closeOnOutsidePress={outsidePress}
      dismissesOutside={dismissesOutside}
      decidedByClick={decidedByClick}
    >
      {(context) => (
        <DialogNesting
          parent={parent}
          root={value}
          nestedOpenDialogs={nestedOpenDialogs}
        >
          {typeof children === 'function' ? children(context) : children}
        </DialogNesting>
      )}
    </OverlayRoot>
  )
}

/**
 * A dialog's nesting, inside its root: while it's open or on the page
 * (exiting), it tells the dialog it's nested in how many dialogs its
 * opening opens there (itself and those open in it), and `0` as it closes
 * or unmounts open, as Base UI's root's interactions do (mounted only
 * then: one that never opened says nothing). Its parent keeps the last
 * report, as Base UI's: a sibling closing clears it. It gives the dialogs
 * nested in it, and its parts, its own, and its root its store.
 */
function DialogNesting(props: {
  parent: DialogParent | null
  root: {
    own: DialogParent
    setBackdropPart: (element: HTMLElement | null) => void
    setModalBackdrop: (element: HTMLElement | null) => void
    elements: React.RefObject<{ store: OverlayRootStore | null }>
  }
  nestedOpenDialogs: number
  children: React.ReactNode
}) {
  const { parent, root, nestedOpenDialogs, children } = props
  const store = useOverlayRoot()
  // Its popup, for its root's press check: written as it commits
  useIsoLayoutEffect(() => {
    root.elements.current.store = store
  }, [root, store])
  const open = store.useState('open')
  const mounted = store.useState('mounted')
  // Only while open or on the page (exiting), as Base UI's interactions
  // mount: a nested dialog that never opened says nothing
  const reports = open || mounted
  // This dialog, as its parent tells its nested dialogs apart
  const [self] = React.useState(() => ({}))
  useIsoLayoutEffect(() => {
    if (!parent || !reports) return undefined
    parent.onNestedDialogOpen(self, open ? nestedOpenDialogs + 1 : 0)
    return () => {
      if (open) parent.onNestedDialogOpen(self, 0)
    }
  }, [parent, self, reports, open, nestedOpenDialogs])
  const value = React.useMemo<OverlayDialogContextValue>(
    () => ({
      nested: parent !== null,
      nestedOpenDialogs,
      setBackdropPart: root.setBackdropPart,
      setModalBackdrop: root.setModalBackdrop,
    }),
    [parent, nestedOpenDialogs, root.setBackdropPart, root.setModalBackdrop],
  )
  return (
    <DialogParentContext.Provider value={root.own}>
      <OverlayDialogContext.Provider value={value}>
        {children}
      </OverlayDialogContext.Provider>
    </DialogParentContext.Provider>
  )
}

export interface OverlayDialogPortalProps extends OverlayPortalProps {}

/**
 * A dialog's portal, as Base UI's `Dialog.Portal`: our portal
 * (`OverlayPortal`), with its root's modal backdrop first in it while one
 * is in force (`modal: true`, its popup exiting too), as Base UI's
 * internal backdrop: uncut, over the whole page.
 */
export const OverlayDialogPortal = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayDialogPortal.Props
>(function OverlayDialogPortal(props, forwardedRef) {
  const { children, ...rest } = props
  return (
    <OverlayPortal {...rest} ref={forwardedRef}>
      <ModalBackdrop />
      {children}
    </OverlayPortal>
  )
})

export namespace OverlayDialogPortal {
  export type State = OverlayPortal.State
  export interface Props extends OverlayDialogPortalProps {}
}

/** Its root's layer's backdrop, while one is in force. */
function ModalBackdrop() {
  const { backdropProps } = useOverlayLayer()
  const { setModalBackdrop } = useOverlayDialog()
  return backdropProps && <div {...backdropProps} ref={setModalBackdrop} />
}

export type OverlayDialogPopupState = {
  open: boolean
  /** Whether the dialog is in another dialog of ours. */
  nested: boolean
  transitionStatus: TransitionStatus
  /** Whether a dialog is open in it. */
  nestedDialogOpen: boolean
}

export interface OverlayDialogPopupProps
  extends OverlayPopupPartProps<OverlayDialogPopup.State> {}

const dialogStateAttributes: PopupStateAttributes = {
  open: (value: unknown): Record<string, string> =>
    value ? { 'data-open': '' } : { 'data-closed': '' },
  transitionStatus: (value: unknown): Record<string, string> | null =>
    value === 'starting'
      ? { 'data-starting-style': '' }
      : value === 'ending'
        ? { 'data-ending-style': '' }
        : null,
  nestedDialogOpen: (value: unknown): Record<string, string> | null =>
    value ? { 'data-nested-dialog-open': '' } : null,
}

/** The keys a dialog's popup keeps from the page, as Base UI's. */
const COMPOSITE_KEYS = /* @__PURE__ */ new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
])

function stopCompositeKeys(event: React.KeyboardEvent) {
  if (COMPOSITE_KEYS.has(event.key)) event.stopPropagation()
}

/**
 * A dialog's popup, as Base UI's `Dialog.Popup` (`OverlayPopupPart`):
 * placed by no positioner, `hidden` while its root isn't mounted (kept
 * mounted), with `data-open` or `data-closed`, the starting and ending
 * styles, `data-nested` (in another dialog of ours),
 * `data-nested-dialog-open` and `--nested-dialogs` (the dialogs open in
 * it). It keeps the arrow keys, `Home` and `End` from the page
 * (`stopPropagation()`, after the consumer's handler, which
 * `preventBaseUIHandler()` skips), as Base UI's.
 */
export const OverlayDialogPopup = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayDialogPopup.Props
>(function OverlayDialogPopup(props, forwardedRef) {
  const store = useOverlayRoot()
  const { nested, nestedOpenDialogs } = useOverlayDialog()
  const open = store.useState('open')
  const mounted = store.useState('mounted')
  const transitionStatus = store.useState('transitionStatus')
  const state: OverlayDialogPopupState = {
    open,
    nested,
    transitionStatus,
    nestedDialogOpen: nestedOpenDialogs > 0,
  }
  return OverlayPopupPart(
    {
      ...props,
      state,
      stateAttributesMapping: dialogStateAttributes,
      hidden: !mounted,
      nestedDialogs: nestedOpenDialogs,
      onOwnKeyDown: stopCompositeKeys,
    },
    forwardedRef,
  )
})

export namespace OverlayDialogPopup {
  export type State = OverlayDialogPopupState
  export interface Props extends OverlayDialogPopupProps {}
}

export interface OverlayDialogBackdropProps extends OverlayBackdropProps {
  /**
   * Renders it in a dialog nested in another too, which hides it by
   * default, as Base UI's.
   * @default false
   */
  forceRender?: boolean | undefined
}

/**
 * A dialog's backdrop part, as Base UI's `Dialog.Backdrop`: our backdrop
 * (`OverlayBackdrop`), not rendered in a dialog nested in another unless
 * `forceRender`. While it's there, a press outside closes the dialog on its
 * `click`.
 */
export const OverlayDialogBackdrop = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayDialogBackdrop.Props
>(function OverlayDialogBackdrop(props, forwardedRef) {
  const { forceRender = false, ...rest } = props
  const { nested, setBackdropPart } = useOverlayDialog()
  const ref = useMergedRefs(forwardedRef, setBackdropPart)
  if (!forceRender && nested) return null
  return <OverlayBackdrop {...rest} ref={ref} />
})

export namespace OverlayDialogBackdrop {
  export type State = OverlayBackdropState
  export interface Props extends OverlayDialogBackdropProps {}
}

export interface OverlayDialogTriggerProps<Payload = unknown>
  extends OverlayTriggerPartProps<Payload> {}

/** A dialog's trigger opens on no hover. */
function useNoHover() {
  return null
}

/**
 * A dialog's trigger, as Base UI's `Dialog.Trigger`: our trigger
 * (`OverlayTriggerPart`) with no hover open, no focus guards beside it and
 * no `data-pressed`.
 */
export const OverlayDialogTrigger = /* @__PURE__ */ React.forwardRef<
  HTMLButtonElement,
  OverlayDialogTrigger.Props
>(function OverlayDialogTrigger(props, forwardedRef) {
  return OverlayTriggerPart(
    {
      ...props,
      useHover: useNoHover,
      hoverElement: false,
      outerGuards: false,
      pressedAttribute: false,
    },
    forwardedRef,
  )
})

export namespace OverlayDialogTrigger {
  export type State = OverlayTriggerState
  export interface Props extends OverlayDialogTriggerProps {}
}

/**
 * A dialog on our own root and layer: CommandMenu's (UI-801). Its parts
 * are the member's own, over this module's: it lends the shared menu parts
 * none.
 */
export const LAYER_DIALOG: OverlayKind<OverlayRootOwnProps> = {
  name: 'dialog',
  Root: OverlayDialogRoot,
  ownLayer: true,
}
