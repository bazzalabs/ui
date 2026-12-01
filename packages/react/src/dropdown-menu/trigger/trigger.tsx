'use client'

import * as React from 'react'
import {
  OverlayTrigger,
  useMenuElement,
  useMenuSurfaceSettings,
  useMenuSurfaceTier,
  useOverlayOpenedByTrigger,
  useTriggerPressClose,
} from '../../internal/popup-menu/members.js'
import { useRender } from '../../utils/base-ui-render.js'
import { mergeElementProps } from '../../utils/merge-element-props.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../utils/resolve-state-props.js'
import type {
  ComponentProps,
  WithPreventableBaseHandlers,
} from '../../utils/types.js'
import { recordRenderArrival } from '../../utils/use-part.js'
import { type DropdownMenuHandle, overlayHandleOf } from '../handle/handle.js'
import { DropdownMenuRootHandleContext } from '../root/root-handle-context.js'
import { DropdownMenuTriggerDataAttributes } from './trigger.data-attrs.js'

export { DropdownMenuTriggerDataAttributes }

export interface DropdownMenuTriggerState extends Record<string, unknown> {
  /**
   * Whether the dropdown menu is open.
   */
  open: boolean
  /**
   * Whether the trigger is disabled.
   */
  disabled: boolean
}

export interface DropdownMenuTriggerProps<Payload = unknown>
  extends WithPreventableBaseHandlers<
    ComponentProps<'button', DropdownMenuTrigger.State>
  > {
  /**
   * Whether the trigger is disabled.
   */
  disabled?: boolean
  /**
   * Whether the menu opens when hovering the trigger.
   * @default false
   */
  openOnHover?: boolean
  /**
   * Delay before opening on hover (in milliseconds).
   * Only applies when `openOnHover` is true.
   * @default 100
   */
  delay?: number
  /**
   * Delay before closing when pointer leaves (in milliseconds).
   * Only applies when `openOnHover` is true.
   * @default 0
   */
  closeDelay?: number
  /**
   * Its id, on its element too: the root's `triggerId` and
   * `defaultTriggerId` name it, and so does the handle's `open()`.
   * Generated when left out.
   */
  id?: string
  /**
   * What it gives the menu as it opens it: the root's `children` function
   * gets it while the menu is open from it.
   */
  payload?: Payload
  /**
   * The handle of the menu it opens (`DropdownMenu.createHandle()`), for a
   * trigger rendered outside that menu's `DropdownMenu.Root`. A detached
   * trigger toggles the menu on its click, as Base UI's popover trigger.
   */
  handle?: DropdownMenuHandle<Payload>
}

const stateAttributesMapping = {
  open: (value: unknown): Record<string, string> | null =>
    value ? { [DropdownMenuTriggerDataAttributes.popupOpen]: '' } : null,
  disabled: (value: unknown): Record<string, string> | null =>
    value ? { 'data-disabled': '' } : null,
}

/**
 * Inner component that renders using useRender.
 */
const DropdownMenuTriggerInner = /* @__PURE__ */ React.forwardRef<
  HTMLButtonElement,
  DropdownMenuTriggerProps & {
    triggerProps: React.ComponentPropsWithRef<'button'>
    triggerState: { open: boolean; disabled: boolean }
  }
>(function DropdownMenuTriggerInner(props, forwardedRef) {
  const {
    render,
    children,
    disabled: _disabled,
    className,
    style,
    triggerProps,
    triggerState,
    openOnHover: _openOnHover,
    delay: _delay,
    closeDelay: _closeDelay,
    ...rest
  } = props

  const state: DropdownMenuTrigger.State = React.useMemo(
    () => ({
      open: triggerState.open,
      disabled: triggerState.disabled,
    }),
    [triggerState.open, triggerState.disabled],
  )

  return useRender({
    // A press's reset, and the click guard, run when a `render` element's
    // handler skips ours too (`useTriggerPressClose`)
    render: recordRenderArrival(render, {
      onPointerDown: rest.onPointerDown,
      onClick: rest.onClick,
    }),
    ref: forwardedRef,
    state,
    stateAttributesMapping,
    props: {
      ...mergeElementProps<'button'>(triggerProps, {
        ...rest,
        className: resolveClassName(className, state),
        style: resolveStyle(style, state),
        children,
      } as Partial<React.ComponentPropsWithRef<'button'>>),
      [DropdownMenuTriggerDataAttributes.slot]: '',
    },
    defaultTagName: 'button',
  })
})

/**
 * A button that opens the dropdown menu.
 * Renders a `<button>` element.
 *
 * Supports `openOnHover` to open the menu when hovering the trigger,
 * with configurable `delay` and `closeDelay`.
 *
 * When `closeOnOutsidePress` is set to `'pointerdown'` on the Root,
 * the trigger closes the menu open from it immediately on pointerdown. A
 * press on a trigger while the menu is open from another moves the menu to
 * it, as Base UI's popover does.
 */
export const DropdownMenuTrigger = /* @__PURE__ */ React.forwardRef(
  function DropdownMenuTrigger(
    props: DropdownMenuTrigger.Props,
    forwardedRef: React.ForwardedRef<HTMLButtonElement>,
  ) {
    // A trigger with the handle of another root than the one it's in (or of
    // a root while it's in none) is a detached one: that root's
    const rootHandle = React.useContext(DropdownMenuRootHandleContext)
    if (props.handle !== undefined && props.handle !== rootHandle) {
      return <DetachedTrigger {...props} ref={forwardedRef} />
    }
    return <TreeTrigger {...props} ref={forwardedRef} />
  },
) as DropdownMenuTriggerComponent

/** The trigger, typed by the payload its handle carries. */
type DropdownMenuTriggerComponent = <Payload = unknown>(
  props: DropdownMenuTrigger.Props<Payload> &
    React.RefAttributes<HTMLButtonElement>,
) => React.ReactElement | null

/**
 * A trigger in its root's tree: a press on it closes the menu open from it
 * on `pointerdown` (with `closeOnOutsidePress="pointerdown"`), and moves the
 * menu open from another trigger to it; it's one of the tree's elements.
 */
const TreeTrigger = /* @__PURE__ */ React.forwardRef<
  HTMLButtonElement,
  DropdownMenuTrigger.Props
>(function TreeTrigger(props, forwardedRef) {
  const {
    disabled,
    openOnHover,
    delay = 100,
    closeDelay,
    onPointerDown,
    onClick,
    id,
    payload,
    // Its root's own: the root's store is the handle's
    handle: _handle,
    ...rest
  } = props

  const tier = useMenuSurfaceTier()
  const { store } = tier
  // The root level's settings, rendered with the root: the trigger has the
  // root's `disabled` in the commit that changes it.
  const {
    closeAll,
    closeOnOutsidePress,
    disabled: rootDisabled,
  } = useMenuSurfaceSettings()
  const isOpen = store.useState('open')
  const isDisabled = disabled || rootDisabled
  // Its id, its trigger part's: generated here when left out, so it knows
  // whether the menu is open from it
  const generatedId = React.useId()
  const triggerId = id ?? generatedId
  const openedHere = useOverlayOpenedByTrigger(triggerId)

  const registerTrigger = useMenuElement('trigger')

  // Combine refs
  const setRef = React.useCallback(
    (element: HTMLButtonElement | null) => {
      registerTrigger(element)
      if (typeof forwardedRef === 'function') {
        forwardedRef(element)
      } else if (forwardedRef) {
        forwardedRef.current = element
      }
    },
    [forwardedRef, registerTrigger],
  )

  // A press on the trigger the menu is open from closes it on pointerdown,
  // after the consumer's handler, and keeps the click it fires from its
  // popup layer's trigger's toggle, which would reopen it. A press on
  // another trigger leaves the menu to that toggle, which moves it there,
  // as Base UI's popover does
  const pressClose = useTriggerPressClose({
    isOpen: isOpen && openedHere,
    closeAll,
    closeOnOutsidePress,
    onPointerDown,
    onClick,
  })

  return (
    <OverlayTrigger
      ref={setRef}
      disabled={isDisabled}
      openOnHover={openOnHover}
      delay={delay}
      closeDelay={closeDelay}
      id={triggerId}
      payload={payload}
      render={(triggerProps, triggerState) => (
        <DropdownMenuTriggerInner
          {...rest}
          onPointerDown={pressClose.onPointerDown}
          onClick={pressClose.onClick}
          disabled={isDisabled}
          triggerProps={triggerProps}
          triggerState={triggerState}
          ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
        />
      )}
    />
  )
})

/**
 * A trigger outside its root's tree, tied to it by its handle: it opens and
 * closes the menu as Base UI's detached popover trigger does (its click
 * toggles it, `trigger-press`; a click on it while the menu is open from
 * another trigger opens it here), with the menu's trigger attributes. The
 * root's settings don't reach it: only its own `disabled` disables it.
 */
const DetachedTrigger = /* @__PURE__ */ React.forwardRef<
  HTMLButtonElement,
  DropdownMenuTrigger.Props
>(function DetachedTrigger(props, forwardedRef) {
  const {
    disabled = false,
    openOnHover,
    delay = 100,
    closeDelay,
    id,
    payload,
    handle,
    ...rest
  } = props
  return (
    <OverlayTrigger
      ref={forwardedRef}
      handle={overlayHandleOf(handle)}
      disabled={disabled}
      openOnHover={openOnHover}
      delay={delay}
      closeDelay={closeDelay}
      id={id}
      payload={payload}
      render={(triggerProps, triggerState) => (
        <DropdownMenuTriggerInner
          {...rest}
          disabled={disabled}
          triggerProps={triggerProps}
          triggerState={triggerState}
          ref={triggerProps.ref as React.Ref<HTMLButtonElement>}
        />
      )}
    />
  )
})

export namespace DropdownMenuTrigger {
  export interface Props<Payload = unknown>
    extends DropdownMenuTriggerProps<Payload> {}
  export type State = DropdownMenuTriggerState
}
