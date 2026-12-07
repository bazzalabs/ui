'use client'

import { useStore } from '@base-ui/utils/store'
import * as React from 'react'
import { useRender } from '../../../../utils/base-ui-render.js'
import {
  resolveClassName,
  resolveStyle,
} from '../../../../utils/resolve-state-props.js'
import type { ComponentProps } from '../../../../utils/types.js'
import {
  recordRenderArrival,
  useComposedHandler,
} from '../../../../utils/use-part.js'
import type { MeasureRow } from '../../../listbox/contexts/surface-tier-context.js'
import {
  type ListboxStore,
  RowWidthContext,
  useStickyRowWidth,
} from '../../../listbox/index.js'
import {
  groupNames,
  groupNameText,
  type ListboxState,
} from '../../../listbox/store/ListboxStore.js'
import {
  getSlotAttribute,
  useMaybeComponentName,
} from '../../contexts/component-name-context.js'
import { useFocusOwner } from '../../contexts/focus-owner-context.js'
import { useMenuTree } from '../../contexts/menu-tree-context.js'
import { useMaybeSubmenuContext } from '../../contexts/submenu-context.js'
import { useMenuSurfaceSettings } from '../../contexts/surface-settings-context.js'
import {
  useMenuEnclosingSurface,
  useMenuSurfaceTier,
} from '../../contexts/surface-tier-context.js'
import { DataListInner } from '../../data-first/data-list.js'
import { useMaybeSurfaceData } from '../../data-first/surface-data-context.js'
import { usePopupMenuKeyboard } from '../../hooks/use-popup-menu-keyboard.js'
import { useTierSubpage } from '../../hooks/use-tier-subpage.js'
import { GroupDescriptionNode } from '../group/group-description.js'
import { PopupMenuListCssVars } from './list.css-vars.js'
import { PopupMenuListDataAttributes } from './list.data-attrs.js'

export { PopupMenuListCssVars, PopupMenuListDataAttributes }

/**
 * State passed to children render function.
 */
export interface PopupMenuListChildrenState {
  /** Current search query */
  search: string
  /** Number of items matching the current filter */
  filteredCount: number
}

// List doesn't expose data attributes - using empty state
export interface PopupMenuListState extends Record<string, unknown> {}

/**
 * The highlight, while the List shows it as its `aria-activedescendant`
 * (`shows`): else `null`, so a highlight move doesn't render the List.
 */
function activeDescendant(state: ListboxState, shows: boolean): string | null {
  return shows ? state.highlightedId : null
}

export interface PopupMenuListProps
  extends Omit<
    ComponentProps<'div', PopupMenuList.State>,
    'children' | 'content'
  > {
  /**
   * Content to render inside the list.
   * Can be a render function that receives the current search state.
   */
  children:
    | React.ReactNode
    | ((state: PopupMenuListChildrenState) => React.ReactNode)

  /**
   * Accessible label for the listbox.
   * @default 'Suggestions'
   */
  label?: string

  /**
   * When true, measures row widths and applies `--row-width` CSS variable.
   * Keeps the list at the maximum width seen while scrolling.
   * Useful for virtualized lists where content width varies.
   * @default true
   */
  measureRowWidth?: boolean

  /**
   * Maximum width cap for row measurement (in pixels).
   * Only used when `measureRowWidth` is true.
   */
  maxRowWidth?: number

  /**
   * Ref to the element that owns the list's scroll position.
   * Use when the semantic list is rendered inside another scroll container.
   */
  scrollContainerRef?: React.RefObject<HTMLElement | null>

  /**
   * When any value in this array changes, previously-measured row IDs are
   * cleared so rows re-measure (the sticky max width is kept — it only ever
   * grows until the menu closes). Use for state that changes row content for
   * the same IDs, e.g. tree rows that re-render as breadcrumb rows when deep
   * search toggles. Values are compared with `Object.is`, so pass stable
   * primitives — an inline object recreated each render would re-trigger
   * every render.
   */
  remeasureDependencies?: React.DependencyList
}

/**
 * Container for popup menu items.
 * Supports render props for accessing search state.
 * Renders a `<div>` element with role="listbox".
 */
export const PopupMenuListPrimitive = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuList.Props
>(function PopupMenuListPrimitive(props, forwardedRef) {
  const {
    children,
    label = 'Suggestions',
    measureRowWidth = true,
    maxRowWidth,
    scrollContainerRef,
    remeasureDependencies,
    render,
    className,
    style,
    onKeyDown,
    onPointerDown,
    ...rest
  } = props

  const { store, surfaceId, rowWidth } = useMenuEnclosingSurface()
  const levelTier = useMenuSurfaceTier('listbox')
  const { depth } = levelTier
  const settings = useMenuSurfaceSettings('listbox')
  const { closeAll } = settings
  const submenuContext = useMaybeSubmenuContext()
  const subpageContext = useTierSubpage(levelTier)
  const popupMenuDisabled = settings.disabled
  const isInputEmbedded = settings.inputEmbedded
  const focusOwnerStore = useFocusOwner()
  const tree = useMenuTree()
  const internalRef = React.useRef<HTMLDivElement>(null)

  // The registered popup holding the list carries the --row-width CSS var.
  // Read on each use: the popup registers in its ref, after the list's
  // layout effects run, so the first read falls back to the list.
  const popupRef = React.useMemo(() => {
    const elements = tree.elements
    return {
      get current() {
        return elements.popupFor(internalRef.current) as HTMLElement | null
      },
    }
  }, [tree])

  // Register list ref with store for scroll behavior
  React.useEffect(() => {
    store.setListRef(internalRef)
  }, [store])

  React.useEffect(() => {
    if (!scrollContainerRef) return

    store.setListScrollContainerRef(scrollContainerRef)
    return () => {
      store.setListScrollContainerRef({ current: null })
    }
  }, [store, scrollContainerRef])

  // Row width measurement - apply CSS var to popup instead of list
  const { queueMeasurement, resetMeasurements, clearMeasuredIds } =
    useStickyRowWidth({
      listRef: internalRef,
      targetRef: popupRef,
      maxWidth: maxRowWidth,
      enabled: measureRowWidth,
    })

  // When any remeasure dependency changes (e.g. deep search toggles), row
  // content can change for the same registration IDs (browse label ↔
  // breadcrumb row). Clear measured IDs and re-queue every currently
  // registered row. Items alone won't re-queue: their measurement effect is
  // keyed on [their surface's row width queue, registrationId], which doesn't change here.
  // Deps are compared manually (runs every render) so callers can pass an
  // array of any length without violating the rules of hooks.
  const prevRemeasureDepsRef = React.useRef<React.DependencyList | null>(null)
  const hasRemeasureBaselineRef = React.useRef(false)
  React.useEffect(() => {
    const prevDeps = prevRemeasureDepsRef.current ?? []
    const hadBaseline = hasRemeasureBaselineRef.current
    prevRemeasureDepsRef.current = remeasureDependencies ?? null
    hasRemeasureBaselineRef.current = true

    if (!measureRowWidth) return
    // First render: record the baseline, nothing to re-measure yet
    if (!hadBaseline) return

    const currDeps = remeasureDependencies ?? []
    const changed =
      prevDeps.length !== currDeps.length ||
      currDeps.some((dep, i) => !Object.is(dep, prevDeps[i]))
    if (!changed) return

    clearMeasuredIds()
    for (const [id, ref] of store.context.refs.itemRefs) {
      if (ref.current) {
        queueMeasurement(ref.current, id)
      }
    }
  })

  // Register resetMeasurements callback with store for close completion
  React.useEffect(() => {
    if (measureRowWidth) {
      store.context.onCloseComplete = resetMeasurements
      return () => {
        store.context.onCloseComplete = undefined
      }
    }
  }, [measureRowWidth, resetMeasurements, store])

  // A list kept mounted while its popup is closed (`keepMounted`) keeps its
  // rows, which don't queue again: when the popup opens again, it measures
  // them again, after the reset its close completing made.
  React.useEffect(() => {
    if (!measureRowWidth) return
    return store.observe('open', (open, wasOpen) => {
      if (!open || wasOpen) return
      for (const [id, ref] of store.context.refs.itemRefs) {
        if (ref.current) queueMeasurement(ref.current, id)
      }
    })
  }, [measureRowWidth, queueMeasurement, store])

  // Publishes everything that registered in this commit at once: a parent's
  // layout effects run after its children's. Rows and items that register
  // later (items register in passive effects) or in a commit the list
  // wasn't part of bump the batch counter, which re-renders the list.
  store.useState('registrationBatch')
  React.useLayoutEffect(() => {
    store.flushPendingRegistrations()
  })

  // The surface's rows queue their measurements with its tier, from their
  // layout effects, which run before this one: the List takes the ones
  // inside it (or drops them, when it doesn't measure). Turning measuring on
  // remounts the rows (the published `RowWidthContext` goes around them),
  // which queue again. It attaches again whenever its element changes (a
  // `render` prop that swaps it remounts the rows inside, which wait for the
  // new element): checked after every render, since the element is read
  // from a ref.
  const rowWidthAttachment = React.useRef<{
    list: HTMLElement
    measure: MeasureRow | null
    detach: () => void
  } | null>(null)
  React.useLayoutEffect(() => {
    const list = internalRef.current
    const measure = measureRowWidth ? queueMeasurement : null
    const current = rowWidthAttachment.current
    if (current?.list === list && current.measure === measure) return
    current?.detach()
    rowWidthAttachment.current = list
      ? { list, measure, detach: rowWidth.attach(list, measure) }
      : null
  })
  React.useLayoutEffect(
    () => () => {
      rowWidthAttachment.current?.detach()
      rowWidthAttachment.current = null
    },
    [],
  )

  // The published row width context, for consumer code
  const rowWidthContextValue = React.useMemo(
    () => (measureRowWidth ? { queueMeasurement } : null),
    [measureRowWidth, queueMeasurement],
  )

  // Get values from store
  const search = store.useState('search')
  const filteredCount = store.useState('filteredCount')
  const hasInput = store.useState('hasInput')
  const listId = store.context.listId

  // When there's no Input, the List should receive focus and handle keyboard nav
  // Note: Auto-focus is handled by Surface when it becomes the focus owner
  const shouldHandleKeyboard = !hasInput && !popupMenuDisabled
  const highlightedId = useStore(store, activeDescendant, shouldHandleKeyboard)

  // Use centralized keyboard navigation hook
  const { handleKeyDown } = usePopupMenuKeyboard({
    store,
    surfaceId,
    focusOwnerStore,
    depth,
    submenuContext,
    subpageContext,
    enabled: shouldHandleKeyboard,
    disabled: popupMenuDisabled,
    enableTypeToSearch: true,
    onKeyDown,
    closeAll,
  })

  // Prevent pointer down from stealing focus from Input.
  // A press on an input itself must keep the browser's native
  // focus-on-pointerdown behavior, so don't cancel it there.
  // After the consumer's handler (`useComposedHandler`): its `preventBaseUIHandler()`
  // lets the press take focus.
  const handleOwnPointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!(event.target instanceof HTMLInputElement)) {
        event.preventDefault()
      }
    },
    [],
  )
  const handlePointerDown = useComposedHandler(
    onPointerDown,
    handleOwnPointerDown,
  )

  const childrenState: PopupMenuList.ChildrenState = React.useMemo(
    () => ({
      search,
      filteredCount,
    }),
    [search, filteredCount],
  )

  const renderedChildren =
    typeof children === 'function' ? children(childrenState) : children

  // Wrap children with RowWidthContext if measurement is enabled
  const wrappedChildren = rowWidthContextValue ? (
    <RowWidthContext.Provider value={rowWidthContextValue}>
      {renderedChildren}
    </RowWidthContext.Provider>
  ) : (
    renderedChildren
  )

  // Get component name for slot attribute
  const componentName = useMaybeComponentName()
  const slotAttr = getSlotAttribute(componentName, 'list')

  return useRender({
    render: recordRenderArrival(render, { onKeyDown: handleKeyDown }),
    ref: [internalRef, forwardedRef],
    props: {
      ...rest,
      ...(slotAttr ? { [slotAttr]: '' } : {}),
      id: listId,
      role: 'listbox',
      'aria-label': label,
      'aria-activedescendant': shouldHandleKeyboard
        ? (highlightedId ?? undefined)
        : undefined,
      tabIndex: shouldHandleKeyboard ? 0 : -1,
      [PopupMenuListDataAttributes.list]: '',
      'data-input-embedded': isInputEmbedded ? '' : undefined,
      className: resolveClassName(className, {}),
      style: resolveStyle(style, {}),
      onKeyDown: handleKeyDown,
      onPointerDown: handlePointerDown,
      children: (
        <>
          {wrappedChildren}
          <GroupValueDescriptions store={store} />
        </>
      ),
    },
    defaultTagName: 'div',
  })
})

/**
 * The hidden description nodes of the groups `GroupValue` rows make without
 * a `Group` (a virtualizer's flat rows), which their options point
 * `aria-describedby` at (ADR-0005). They belong to the list, not to a row, so
 * they stay while the rows that named them are scrolled out of the window.
 */
function GroupValueDescriptions({ store }: { store: ListboxStore }) {
  const names = useStore(store, groupNames)
  if (names.size === 0) return null
  return (
    <>
      {Array.from(names.values(), (name) => {
        const text = groupNameText(name)
        return text ? (
          <GroupDescriptionNode key={name.id} id={name.id} text={text} />
        ) : null
      })}
    </>
  )
}

export const PopupMenuList = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  PopupMenuList.Props
>(function PopupMenuList(props, forwardedRef) {
  const dataSurfaceCtx = useMaybeSurfaceData()
  const { store } = useMenuEnclosingSurface()
  const search = store.useState('search')
  const normalizedSearch = store.useState('normalizedSearch')

  if (dataSurfaceCtx) {
    return (
      <DataListInner
        ref={forwardedRef}
        {...props}
        content={dataSurfaceCtx.content}
        asyncContent={dataSurfaceCtx.asyncContent}
        asyncContentMode={dataSurfaceCtx.asyncContentMode}
        asyncContentReveal={dataSurfaceCtx.asyncContentReveal}
        deepSearchConfig={dataSurfaceCtx.deepSearchConfig}
        includeInDeepSearch={dataSurfaceCtx.includeInDeepSearch}
        filter={dataSurfaceCtx.filter}
        search={search}
        normalizedSearch={normalizedSearch}
        store={store}
      />
    )
  }

  return <PopupMenuListPrimitive ref={forwardedRef} {...props} />
})

export namespace PopupMenuList {
  export type State = PopupMenuListState
  export type ChildrenState = PopupMenuListChildrenState
  export interface Props extends PopupMenuListProps {}
}
