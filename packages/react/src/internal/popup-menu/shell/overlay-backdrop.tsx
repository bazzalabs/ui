'use client'

import { REASONS, type TransitionStatus } from '@bazza-ui/menu-core'
import * as React from 'react'
import { useRender } from '../../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../utils/resolve-state-props.js'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../../utils/types.js'
import { useOverlayRoot } from './overlay-root.js'

// ============================================================================
// Our own popover backdrop (UI-780), as Base UI's `Popover.Backdrop`: the
// consumer's overlay beneath the popup, where it renders it (inside the
// portal, before the positioner). Not the modal popup's internal backdrop,
// which the positioner renders. Unwired until the members switch (UI-774).
// ============================================================================

export type OverlayBackdropState = {
  open: boolean
  transitionStatus: TransitionStatus
}

export interface OverlayBackdropProps
  extends WithPreventableBaseHandlers<
    ComponentProps<'div', OverlayBackdrop.State>
  > {}

const backdropStateAttributes = {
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
 * An overlay beneath the popup, as Base UI's popover backdrop: a
 * `presentation` `<div>`, `hidden` while its root isn't mounted (kept
 * mounted), with `data-open` or `data-closed` and the starting and ending
 * styles, unselectable, and letting presses through while a hover opened
 * the popup. A press on it is outside the popup.
 */
export const OverlayBackdrop = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  OverlayBackdrop.Props
>(function OverlayBackdrop(props, forwardedRef) {
  const { render, className, style, ...rest } = props
  const store = useOverlayRoot()
  const open = store.useState('open')
  const mounted = store.useState('mounted')
  const transitionStatus = store.useState('transitionStatus')
  const openReason = store.useState('openReason')
  const state: OverlayBackdropState = { open, transitionStatus }
  return useRender({
    render,
    ref: forwardedRef,
    state,
    stateAttributesMapping: backdropStateAttributes,
    props: {
      role: 'presentation',
      hidden: !mounted,
      ...rest,
      className: resolveClassName(className, state),
      style: {
        pointerEvents: openReason === REASONS.triggerHover ? 'none' : undefined,
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...resolveStyle(style, state),
      },
    },
    defaultTagName: 'div',
  })
})

export namespace OverlayBackdrop {
  export type State = OverlayBackdropState
  export interface Props extends OverlayBackdropProps {}
}
