'use client'

import * as React from 'react'
import { useRender } from '../../../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../../../utils/types.js'
import { useRowPosition } from '../../../listbox/hooks/use-row-position.js'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import { useMenuEnclosingSurface } from '../../contexts/surface-tier-context.js'
import { useMaybeAsyncMenuCoordinator } from '../../data-first/async-coordinator.js'
import { PopupMenuLoadingDataAttributes } from './loading.data-attrs.js'

// Loading doesn't have any state - using an empty object type
export interface PopupMenuLoadingState extends Record<string, unknown> {
  first: boolean
  last: boolean
}

const stateAttributesMapping = {
  first: (value: unknown) =>
    value ? { [PopupMenuLoadingDataAttributes.first]: '' } : null,
  last: (value: unknown) =>
    value ? { [PopupMenuLoadingDataAttributes.last]: '' } : null,
}

export interface PopupMenuLoadingProps
  extends ComponentProps<'div', PopupMenuLoading.State> {
  children: React.ReactNode

  /**
   * Whether to force render the loading indicator regardless of async loading state.
   * When true, the component always renders, allowing you to control visibility externally.
   * @default false
   */
  forceMount?: boolean
}

/**
 * Renders when async content is in initial loading.
 * Only visible during first-load phases (unless `forceMount` is true).
 * Renders a `<div>` element.
 */
export const PopupMenuLoading = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuLoading.Props
>(function PopupMenuLoading(props, forwardedRef) {
  const {
    forceMount = false,
    render,
    className,
    style,
    children,
    ...rest
  } = props

  const { store } = useMenuEnclosingSurface()
  const rowId = React.useId()
  const [rowElement, setRowElement] = React.useState<HTMLElement | null>(null)

  // Get component name for slot attribute
  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(componentName, 'loading')

  const asyncCoordinator = useMaybeAsyncMenuCoordinator()
  // In `asyncContentReveal: 'block'` mode the last settled list stays up while
  // a new search loads; `Loading` doesn't show over it.
  const holdsSettledList =
    asyncCoordinator?.rootReveal.block === true &&
    asyncCoordinator.rootReveal.settledOnce &&
    !asyncCoordinator.rootReveal.settled
  const isLoading =
    asyncCoordinator && !holdsSettledList
      ? asyncCoordinator.isRootLoading ||
        (asyncCoordinator.isAnyLoading &&
          asyncCoordinator.searchQuery.length > 0)
      : false
  const shouldRender = forceMount || isLoading

  // A row while it shows: it leaves the registry in the commit that hides it.
  React.useLayoutEffect(() => {
    if (!rowElement || !shouldRender) return undefined
    return store.registerRow(rowId, rowElement, { kind: 'loading' })
  }, [rowElement, rowId, shouldRender, store])

  const { first, last } = useRowPosition(store, rowId)
  const state = React.useMemo(() => ({ first, last }), [first, last])

  const element = useRender({
    render,
    ref: [setRowElement, forwardedRef],
    state,
    stateAttributesMapping,
    props: {
      ...rest,
      ...(slotAttr ? { [slotAttr]: '' } : {}),
      role: 'presentation',
      className: resolveClassName(className, state),
      style: resolveStyle(style, state),
      children,
    },
    defaultTagName: 'div',
  })

  // Check async loading state.
  // Two cases where we show the loading indicator:
  // 1. The __root__ loader (DataSurface's own asyncContent) is loading
  // 2. ANY loader is in initial loading AND the user has typed a search query
  //
  // Case 2 distinguishes between:
  // - Root menu deep search ("se") → user is waiting for results → show spinner
  // - Submenu opened with minLength=0 → just preloading child loaders → no spinner (Bug #6)
  if (!shouldRender) {
    return null
  }

  return element
})

export namespace PopupMenuLoading {
  export type State = PopupMenuLoadingState
  export interface Props extends PopupMenuLoadingProps {}
}
