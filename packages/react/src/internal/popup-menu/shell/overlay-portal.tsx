'use client'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { useRender } from '../../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../utils/resolve-state-props.js'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../../utils/types.js'
import { LAYER_PORTAL } from '../layer/dom-environment.js'
import { useOverlayLayer, useOverlayRoot } from './overlay-root.js'

// ============================================================================
// Our own popover portal (UI-771), as Base UI's `Popover.Portal` (its
// `FloatingPortal`): a container element of its own (`data-layer-portal`,
// which the marks outside a popup read, UI-769) in the page's body, the
// `container` given, or the portal of the popup it's nested in; rendered
// while its root is mounted, or always with `keepMounted`. Unwired until
// the members switch (UI-774).
// ============================================================================

/** The portal container a popup part renders in: a nested portal goes there. */
const PortalNodeContext =
  /* @__PURE__ */ React.createContext<HTMLElement | null>(null)

if (process.env.NODE_ENV !== 'production') {
  PortalNodeContext.displayName = 'PortalNodeContext'
}

/** The `aria-owns` span's, as Base UI's (in view, unseen). */
const OWNER_STYLE: React.CSSProperties = {
  clipPath: 'inset(50%)',
  position: 'fixed',
  top: 0,
  left: 0,
}

/** A portal's state: it has none (as Base UI's portal), and no index signature. */
export type OverlayPortalState = Record<never, never>

export interface OverlayPortalProps
  extends WithPreventableBaseHandlers<
    ComponentProps<'div', OverlayPortal.State>
  > {
  /**
   * Where the portal goes: an element, a shadow root, or a ref to one;
   * `null` waits for one. Left out, the portal of the popup it's nested
   * in, else the page's body.
   */
  container?:
    | Element
    | ShadowRoot
    | React.RefObject<Element | ShadowRoot | null>
    | null
    | undefined
  /**
   * Keeps the portal and its popup on the page while closed (hidden, the
   * positioner's `hidden`).
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * Portals a popup out of the page's flow, as Base UI's popover portal does:
 * into a `<div>` of its own (with an `id` and `data-layer-portal`), placed
 * in its container once that's resolved, in a layout effect (so rendering
 * on a server renders nothing), and its children into that `<div>` once
 * it's on the page. Rendered while its root is mounted, or always with
 * `keepMounted`. While its popup is open, Base UI's focus guards render
 * where it does, with a span owning its element (`aria-owns`) between them:
 * Shift+Tab from the page after them enters the popup at its end.
 */
export const OverlayPortal = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayPortal.Props
>(function OverlayPortal(props, forwardedRef) {
  const { keepMounted = false, ...portalProps } = props
  const store = useOverlayRoot()
  const mounted = store.useState('mounted')
  if (!mounted && !keepMounted) return null
  return <OverlayPortalNode {...portalProps} ref={forwardedRef} />
})

const OverlayPortalNode = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  Omit<OverlayPortal.Props, 'keepMounted'>
>(function OverlayPortalNode(props, forwardedRef) {
  const { container, children, render, className, style, ...rest } = props
  const parent = React.useContext(PortalNodeContext)
  const store = useOverlayRoot()
  const open = store.useState('open')
  const { outerGuards } = useOverlayLayer()
  const id = React.useId()
  const [target, setTarget] = React.useState<Element | ShadowRoot | null>(null)
  const [node, setNode] = React.useState<HTMLDivElement | null>(null)

  const targetRef = React.useRef<Element | ShadowRoot | null>(null)
  useIsoLayoutEffect(() => {
    const given =
      container && 'current' in container ? container.current : container
    // Waits for one, when it's `null`
    const next = container === null ? null : (given ?? parent ?? document.body)
    if (next === targetRef.current) return
    targetRef.current = next
    // It renders anew there: its children wait for its new element
    setNode(null)
    setTarget(next)
  }, [container, parent])

  const setNodeRef = React.useCallback((element: HTMLDivElement | null) => {
    if (element) setNode(element)
  }, [])

  const state: OverlayPortalState = {}
  const element = useRender({
    render,
    ref: [forwardedRef, setNodeRef],
    state,
    props: {
      id,
      [LAYER_PORTAL]: '',
      ...rest,
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
    },
    defaultTagName: 'div',
  })

  if (!target) return null
  // Base UI's guards where the portal renders, while its popup is open, and
  // the span that owns the portal's element for assistive tech between them
  const guards = open && node && outerGuards?.beforePortal ? outerGuards : null
  // The rendered element's, as Base UI's: a `render` element may set its own
  const nodeId = node?.id || undefined
  return (
    <>
      {createPortal(element, target)}
      {guards?.beforePortal && <span {...guards.beforePortal} />}
      {guards && <span aria-owns={nodeId} style={OWNER_STYLE} />}
      {node &&
        createPortal(
          <PortalNodeContext.Provider value={node}>
            {children}
          </PortalNodeContext.Provider>,
          node,
        )}
      {guards?.afterPortal && <span {...guards.afterPortal} />}
    </>
  )
})

export namespace OverlayPortal {
  export type State = OverlayPortalState
  export interface Props extends OverlayPortalProps {}
}
