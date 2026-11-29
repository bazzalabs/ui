'use client'

import type { SubpageTriggerFields } from '@bazza-ui/menu-core'
import * as React from 'react'
import {
  resolveClassName,
  resolveStyle,
} from '../../../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../../../utils/types.js'
import { preventedBeforePart, usePart } from '../../../../utils/use-part.js'
import { ItemContext } from '../../../listbox/index.js'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import { useFocusOwner } from '../../contexts/focus-owner-context.js'
import { useMenuEnclosingSurface } from '../../contexts/surface-tier-context.js'
import { usePopupMenuItem } from '../../hooks/use-popup-menu-item.js'
import { PopupMenuSubpageTriggerDataAttributes } from './subpage-trigger.data-attrs.js'

export { PopupMenuSubpageTriggerDataAttributes }

export interface PopupMenuSubpageTriggerState extends Record<string, unknown> {
  /** Whether this is a subpage trigger (always true). */
  subpageTrigger: boolean
  /** Whether the target page is active. */
  popupOpen: boolean
  /** Whether the target page owns keyboard focus. */
  popupFocused: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
  /** Whether the item is disabled. */
  disabled: boolean
  first: boolean
  last: boolean
  firstInGroup: boolean
  lastInGroup: boolean
}

const stateAttributesMapping = {
  subpageTrigger: (value: unknown) =>
    value
      ? { [PopupMenuSubpageTriggerDataAttributes.subpageTrigger]: '' }
      : null,
  popupOpen: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.popupOpen]: '' } : null,
  popupFocused: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.popupFocused]: '' } : null,
  highlighted: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.highlighted]: '' } : null,
  disabled: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.disabled]: '' } : null,
  first: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.first]: '' } : null,
  last: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.last]: '' } : null,
  firstInGroup: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.firstInGroup]: '' } : null,
  lastInGroup: (value: unknown) =>
    value ? { [PopupMenuSubpageTriggerDataAttributes.lastInGroup]: '' } : null,
}

export interface PopupMenuSubpageTriggerProps
  extends SubpageTriggerFields,
    ComponentProps<'div', PopupMenuSubpageTrigger.State> {}

/**
 * A menu item that pushes a new page in the same popup.
 * Renders a `<div>` element with role="menuitem".
 */
export const PopupMenuSubpageTrigger = React.forwardRef<
  HTMLDivElement,
  PopupMenuSubpageTrigger.Props
>(function PopupMenuSubpageTrigger(props, forwardedRef) {
  const {
    id: idProp,
    value,
    keywords,
    disabled: disabledProp = false,
    forceMount = false,
    forceOrder,
    forceScore,
    targetPageId,
    render,
    className,
    style,
    onPointerDown,
    children,
    'aria-describedby': ariaDescribedBy,
    ...rest
  } = props

  const focusOwnerStore = useFocusOwner()
  // The trigger's pages are its popup's: the popup of the Surface it's a
  // row of, whose subpages are in the menu tree.
  const { tree, popupId } = useMenuEnclosingSurface()
  const activePageId = tree.useState('activeSubpage', popupId)

  const openTargetPage = React.useCallback(() => {
    const didOpen = tree.openPage(popupId, targetPageId)
    if (!didOpen) {
      return
    }

    const targetSurfaceId = tree.select('pageSurfaceId', popupId, targetPageId)
    if (targetSurfaceId) {
      focusOwnerStore.setOwnerId(targetSurfaceId)
    }
  }, [tree, popupId, targetPageId, focusOwnerStore])

  const item = usePopupMenuItem({
    id: idProp,
    value,
    keywords,
    disabled: disabledProp,
    forceMount,
    forceOrder,
    forceScore,
    isSubmenuTrigger: false,
    closeOnClick: false,
    onSelect: openTargetPage,
    children,
    describedBy: ariaDescribedBy,
  })

  const disabled = item.disabled

  const isTargetOpen = activePageId === targetPageId
  // Read as it renders, which it does whenever the open page changes.
  const targetSurfaceId = tree.select('pageSurfaceId', popupId, targetPageId)
  const isPopupFocused = focusOwnerStore.useState(
    'isOwner',
    targetSurfaceId ?? '',
  )

  const handlePointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      item.handlers.onPointerDown(event)
      onPointerDown?.(event)
    },
    [item.handlers, onPointerDown],
  )

  const handleClick = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!preventedBeforePart(event)) {
        item.handlers.onClick(event)
      }
    },
    [item.handlers],
  )

  const handlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!preventedBeforePart(event)) {
        item.handlers.onPointerMove(event)
      }
    },
    [item.handlers],
  )

  const state: PopupMenuSubpageTrigger.State = React.useMemo(
    () => ({
      subpageTrigger: true,
      popupOpen: isTargetOpen,
      popupFocused: isPopupFocused,
      highlighted: item.isHighlighted,
      disabled,
      first: item.positional.first,
      last: item.positional.last,
      firstInGroup: item.positional.firstInGroup,
      lastInGroup: item.positional.lastInGroup,
    }),
    [
      isTargetOpen,
      isPopupFocused,
      item.isHighlighted,
      disabled,
      item.positional,
    ],
  )

  const wrappedChildren = (
    <ItemContext.Provider value={item.contextValue}>
      {children}
    </ItemContext.Provider>
  )

  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(componentName, 'subpage-trigger')

  return usePart({
    render,
    ref: [item.ref, item.rowRef, forwardedRef],
    state,
    stateAttributesMapping,
    consumer: rest,
    props: {
      ...(slotAttr ? { [slotAttr]: '' } : {}),
      id: item.id,
      role: 'menuitem',
      'aria-describedby': item.describedBy,
      'aria-haspopup': 'menu',
      'aria-expanded': isTargetOpen,
      tabIndex: -1,
      'aria-disabled': disabled || undefined,
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
      onPointerDown: handlePointerDown,
      onClick: handleClick,
      onPointerMove: handlePointerMove,
      children: wrappedChildren,
    },
    enabled: item.isVisible,
    defaultTagName: 'div',
  })
})

export namespace PopupMenuSubpageTrigger {
  export type State = PopupMenuSubpageTriggerState
  export interface Props extends PopupMenuSubpageTriggerProps {}
}
