'use client'

import { useStableCallback } from '@base-ui/utils/useStableCallback'
import type { LinkItemFields } from '@bazza-ui/menu-core'
import * as React from 'react'
import {
  resolveClassName,
  resolveStyle,
} from '../../../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../../../utils/types.js'
import {
  preventedBeforePart,
  thenAlways,
  useComposedHandler,
  usePart,
} from '../../../../utils/use-part.js'
import { ItemContext } from '../../../listbox/index.js'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import { useMenuSurfaceSettings } from '../../contexts/surface-settings-context.js'
import { usePopupMenuItem } from '../../hooks/use-popup-menu-item.js'
import { PopupMenuLinkItemDataAttributes } from './link-item.data-attrs.js'

export { PopupMenuLinkItemDataAttributes }

export interface PopupMenuLinkItemState extends Record<string, unknown> {
  highlighted: boolean
  disabled: boolean
  first: boolean
  last: boolean
  firstInGroup: boolean
  lastInGroup: boolean
}

export interface PopupMenuLinkItemProps
  extends LinkItemFields,
    Omit<ComponentProps<'a', PopupMenuLinkItem.State>, 'onSelect'> {}

const stateAttributesMapping = {
  highlighted: (value: unknown): Record<string, string> | null =>
    value ? { [PopupMenuLinkItemDataAttributes.highlighted]: '' } : null,
  disabled: (value: unknown): Record<string, string> | null =>
    value ? { [PopupMenuLinkItemDataAttributes.disabled]: '' } : null,
  first: (value: unknown): Record<string, string> | null =>
    value ? { [PopupMenuLinkItemDataAttributes.first]: '' } : null,
  last: (value: unknown): Record<string, string> | null =>
    value ? { [PopupMenuLinkItemDataAttributes.last]: '' } : null,
  firstInGroup: (value: unknown): Record<string, string> | null =>
    value ? { [PopupMenuLinkItemDataAttributes.firstInGroup]: '' } : null,
  lastInGroup: (value: unknown): Record<string, string> | null =>
    value ? { [PopupMenuLinkItemDataAttributes.lastInGroup]: '' } : null,
}

export const PopupMenuLinkItem = /* @__PURE__ */ React.forwardRef<
  HTMLAnchorElement,
  PopupMenuLinkItem.Props
>(function PopupMenuLinkItem(props, forwardedRef) {
  const {
    id,
    value,
    keywords,
    disabled: disabledProp = false,
    onSelect: onSelectProp,
    forceMount = false,
    closeOnClick = false,
    shortcut,
    forceOrder,
    forceScore,
    render,
    className,
    style,
    onClick,
    children,
    'aria-describedby': ariaDescribedBy,
    ...rest
  } = props
  const onSelect = useStableCallback(onSelectProp)
  const { closeAll } = useMenuSurfaceSettings('listbox')
  const anchorRef = React.useRef<HTMLAnchorElement>(null)
  const item = usePopupMenuItem({
    id,
    value,
    keywords,
    disabled: disabledProp,
    forceMount,
    shortcut,
    forceOrder,
    forceScore,
    closeOnClick,
    children,
    describedBy: ariaDescribedBy,
  })
  const disabled = item.disabled

  React.useEffect(() => {
    const handleSelect = () => {
      if (disabled) return
      anchorRef.current?.click()
    }
    return item.registerSelect(handleSelect)
  }, [disabled, item])

  const state: PopupMenuLinkItem.State = React.useMemo(
    () => ({
      highlighted: item.isHighlighted,
      disabled,
      first: item.positional.first,
      last: item.positional.last,
      firstInGroup: item.positional.firstInGroup,
      lastInGroup: item.positional.lastInGroup,
    }),
    [item.isHighlighted, disabled, item.positional],
  )
  // The link's own click handling runs after the consumer's, which
  // `preventBaseUIHandler()` in skips it (`preventDefault()` only keeps the
  // browser from following the link). A disabled
  // link never navigates, whatever the consumer's handler did (`thenAlways`,
  // a throw included): that guard isn't skippable.
  const handleOwnClick = React.useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (preventedBeforePart(event)) return
      if (disabled) return
      onSelect?.()
      if (
        closeOnClick &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey
      ) {
        closeAll()
      }
    },
    [disabled, onSelect, closeOnClick, closeAll],
  )
  const composedClick = useComposedHandler(onClick, handleOwnClick)
  const handleClick = React.useMemo(
    () =>
      thenAlways(
        composedClick,
        (event: React.MouseEvent<HTMLAnchorElement>) => {
          if (disabled) event.preventDefault()
        },
      ),
    [composedClick, disabled],
  )
  const handleOwnPointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLAnchorElement>) => {
      item.handlers.onPointerDown(
        event as unknown as React.PointerEvent<HTMLDivElement>,
      )
    },
    [item.handlers],
  )
  const handlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLAnchorElement>) => {
      if (!preventedBeforePart(event)) {
        item.handlers.onPointerMove(
          event as unknown as React.PointerEvent<HTMLDivElement>,
        )
      }
    },
    [item.handlers],
  )
  const wrappedChildren = (
    <ItemContext.Provider value={item.contextValue}>
      {children}
    </ItemContext.Provider>
  )
  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(componentName, 'link-item')

  return usePart({
    render,
    ref: [
      item.ref as React.Ref<HTMLAnchorElement>,
      item.rowRef as React.Ref<HTMLAnchorElement>,
      anchorRef,
      forwardedRef,
    ],
    state,
    stateAttributesMapping,
    consumer: rest,
    props: {
      ...(slotAttr ? { [slotAttr]: '' } : {}),
      id: item.id,
      role: 'option',
      'aria-describedby': item.describedBy,
      tabIndex: -1,
      'aria-selected': item.isHighlighted,
      'aria-disabled': disabled || undefined,
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
      onClick: handleClick,
      onPointerMove: handlePointerMove,
      onPointerDown: handleOwnPointerDown,
      children: wrappedChildren,
    },
    enabled: item.isVisible,
    defaultTagName: 'a',
  })
})

export namespace PopupMenuLinkItem {
  export type State = PopupMenuLinkItemState
  export interface Props extends PopupMenuLinkItemProps {}
}
