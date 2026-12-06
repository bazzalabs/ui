// The base code's `useListboxItem` (9bc01f62), verbatim but for its imports,
// which reach the same modules from here: the reference the inference
// differential test (`inference-differential.test.tsx`) compares against.
'use client'

import { useStore } from '@base-ui/utils/store'
import * as React from 'react'
import { preventedBeforePart } from '../../../../utils/use-part.js'
import { useMaybeCollectionRows } from '../../contexts/collection-row-context.js'
import { useGroupContext } from '../../contexts/group-context.js'
import type { ItemContextValue } from '../../contexts/item-context.js'
import {
  useEnclosingSurface,
  useSurfaceTier,
} from '../../contexts/surface-tier-context.js'
import {
  bindDataRow,
  isVisible as isVisibleSelector,
  refreshDataRows,
} from '../../store/ListboxStore.js'
import { normalizeValue } from '../../utils/normalize.js'
import { useRowPosition } from '../use-row-position.js'

/**
 * Aim guard refs for submenu navigation.
 * Optional - only needed for popup menus with submenus.
 */
export interface AimGuardRefs {
  /** Whether aim guard is currently active */
  aimGuardActiveRef: React.RefObject<boolean>
  /** The depth at which aim guard is active (null when not guarding) */
  guardedDepthRef: React.RefObject<number | null>
}

/**
 * Parameters for the useListboxItem hook.
 */
export interface UseListboxItemParams {
  /**
   * Explicit unique identifier for this item in the store.
   * Takes highest priority for item registration.
   * Used by data-first APIs to ensure consistent IDs.
   */
  id?: string

  /**
   * Unique value for this item used as identifier and for filtering.
   * If not provided, will be inferred from textContent.
   * Used for registration when `id` is not provided.
   */
  value?: string

  /**
   * Additional keywords to match against when filtering.
   * Useful for aliases or synonyms.
   */
  keywords?: string[]

  /**
   * Whether this item is disabled.
   * Disabled items are not selectable and are skipped during keyboard navigation.
   */
  disabled?: boolean

  /**
   * Whether this item can be activated via Enter or click.
   * Non-activatable items remain highlightable.
   * @default true
   */
  activatable?: boolean

  /**
   * Whether to force render this item regardless of filter results.
   * @default false
   */
  forceMount?: boolean

  /**
   * Keyboard shortcut to trigger this item.
   * When the menu is focused and the user presses this key, the item will be selected.
   * Should be a single character (e.g., "1", "a", etc.).
   */
  shortcut?: string

  /**
   * Forces this row's relative order during score-based sorting.
   * Lower values appear earlier.
   * @default 0
   */
  forceOrder?: number

  /**
   * Overrides this row's computed fuzzy-match score.
   * Useful for pinning or manually ranking rows in score-based views.
   */
  forceScore?: number

  /**
   * Whether this item is a submenu trigger (for store registration).
   * @default false
   */
  isSubmenuTrigger?: boolean

  /**
   * Callback when this item is selected (via click or Enter key).
   * For simple items, pass this directly. For checkbox/radio items,
   * use registerSelect() to register a dynamic handler.
   */
  onSelect?: () => void

  /**
   * Whether selecting this item should close the menu.
   * @default true
   */
  closeOnClick?: boolean

  /**
   * Callback invoked after selection occurs (via click).
   * Called with the item's ID. The consumer handles any
   * post-selection behavior like closing menus.
   */
  onAfterSelect?: (itemId: string) => void

  /**
   * Children (used for text content inference when value is not provided).
   */
  children?: React.ReactNode

  /**
   * Optional aim guard refs for popup menu navigation.
   * When provided, pointer move events will respect the aim guard.
   */
  aimGuard?: AimGuardRefs

  /**
   * The consumer's own `aria-describedby` for the row. It's merged with the
   * id of the row's group description into `describedBy`.
   */
  describedBy?: string
}

/**
 * Return value from the useListboxItem hook.
 */
export interface UseListboxItemReturn {
  /** Unique ID for this item (DOM ID for aria-activedescendant) */
  id: string

  /**
   * Store identifier for this item.
   * Use this when calling store methods like setHighlightedId, registerSubmenuOpen, etc.
   * This is the `value` prop (or inferred from textContent).
   */
  storeId: string

  /** Ref to attach to the item element */
  ref: React.RefObject<HTMLDivElement | null>

  /** Callback ref that tracks the mounted row element for positional attributes. Merge into the rendered element's ref. */
  rowRef: (element: HTMLElement | null) => void

  /** Positional state among visible rows (all false in virtualized mode). */
  positional: {
    first: boolean
    last: boolean
    firstInGroup: boolean
    lastInGroup: boolean
  }

  /** Whether item is currently highlighted */
  isHighlighted: boolean

  /** Whether item should be rendered (passes filter) */
  isVisible: boolean

  /**
   * The row's `aria-describedby`: its group's description id (when the group
   * has a label) followed by the consumer's own ids.
   */
  describedBy: string | undefined

  /** Context value to provide to children via ItemContext.Provider */
  contextValue: ItemContextValue

  /**
   * Event handlers to spread on the element.
   * These handle click, pointer move, and pointer down events.
   */
  handlers: {
    onClick: React.MouseEventHandler<HTMLDivElement>
    onPointerMove: React.PointerEventHandler<HTMLDivElement>
    onPointerDown: React.PointerEventHandler<HTMLDivElement>
  }

  /**
   * Register a custom onSelect handler.
   * This is useful for checkbox/radio items where the select behavior
   * needs to be customized (e.g., toggle checked state).
   * Returns an unregister function.
   */
  registerSelect: (handler: (() => void) | undefined) => () => void
}

/**
 * Hook that provides all shared logic for navigatable/highlightable listbox items.
 *
 * This hook handles:
 * - Item registration with the listbox store
 * - Highlight state management (keyboard and pointer)
 * - Filter/search visibility
 * - Scroll into view on keyboard navigation
 * - Click, pointer move, and pointer down event handlers
 * - Optional aim guard integration (for submenu navigation)
 *
 * @example
 * ```tsx
 * function CustomItem(props) {
 *   const item = useListboxItem({
 *     value: props.value,
 *     disabled: props.disabled,
 *     onSelect: props.onSelect,
 *   })
 *
 *   if (!item.isVisible) return null
 *
 *   return (
 *     <ItemContext.Provider value={item.contextValue}>
 *       <div
 *         ref={item.ref}
 *         {...item.handlers}
 *         data-highlighted={item.isHighlighted || undefined}
 *       >
 *         {props.children}
 *       </div>
 *     </ItemContext.Provider>
 *   )
 * }
 * ```
 */
export function useListboxItem(
  params: UseListboxItemParams,
): UseListboxItemReturn {
  const {
    id: idProp,
    value: valueProp,
    keywords,
    disabled = false,
    activatable = true,
    forceMount = false,
    shortcut,
    forceOrder,
    forceScore,
    isSubmenuTrigger = false,
    onSelect,
    closeOnClick = true,
    onAfterSelect,
    children,
    aimGuard,
    describedBy: describedByProp,
  } = params

  // The row is in the store of the Surface it's mounted in, and at its
  // level's depth.
  const surface = useEnclosingSurface()
  const { store } = surface
  const groupContext = useGroupContext()
  const { depth } = useSurfaceTier()

  const ref = React.useRef<HTMLDivElement>(null)

  // Positional row registry: stable per-instance row id + mounted element
  const rowId = React.useId()
  const [rowElement, setRowElement] = React.useState<HTMLElement | null>(null)

  const collectionRows = useMaybeCollectionRows()

  // Infer value from textContent if not provided
  const [inferredValue, setInferredValue] = React.useState<string>('')

  // biome-ignore lint/correctness/useExhaustiveDependencies(children): children is an intentional trigger dep — re-infer the value from textContent when content changes
  React.useLayoutEffect(() => {
    if (idProp === undefined && valueProp === undefined && ref.current) {
      const textContent = ref.current.textContent?.trim() ?? ''
      setInferredValue(textContent)
    }
  }, [idProp, valueProp, children])

  // Registration ID priority: id prop > value prop > textContent inference
  // This ensures data-first APIs can provide explicit IDs that match their internal tracking
  // Note: valueProp is normalized (trimmed) to match cmdk's behavior
  const registrationId = idProp ?? (normalizeValue(valueProp) || inferredValue)

  // Generate a stable ID for DOM id attribute (aria-activedescendant, etc.)
  // When id prop is provided (data-first APIs), use it directly for DOM ID
  // This ensures aria-activedescendant works correctly with composite IDs
  const generatedDomId = React.useId()
  const domId = idProp ?? `item-${generatedDomId}`

  // A row a data-first list renders from its rows: the store's Data adapter
  // already has it, so it binds its element (and what its part was given)
  // under its Resolved ID, and neither registers nor is rescored. Any other
  // row, a JSX row next to the data rows included, registers.
  const isCollectionRow =
    collectionRows !== null &&
    collectionRows.store === store &&
    registrationId !== '' &&
    collectionRows.has(registrationId)
  const positionId = isCollectionRow ? registrationId : rowId

  // Stabilize keywords to prevent infinite loops when passed as inline arrays
  // We use JSON.stringify to compare by value rather than reference
  // Keywords are also normalized (trimmed) to match cmdk's behavior
  const normalizedKeywords = keywords
    ?.map((k) => normalizeValue(k))
    .filter(Boolean)
  const keywordsKey = normalizedKeywords
    ? JSON.stringify(normalizedKeywords)
    : undefined

  // Register item with store (using registrationId as the unique identifier)
  // biome-ignore lint/correctness/useExhaustiveDependencies: keywordsKey is a stable by-value stand-in for normalizedKeywords — depending on the array itself (new identity every render) causes an infinite register/recompute loop
  React.useEffect(() => {
    if (isCollectionRow) return
    if (!registrationId && !forceMount) return

    const unregister = store.registerItem(registrationId, {
      value: registrationId,
      keywords: normalizedKeywords,
      groupId: groupContext?.groupId,
      disabled,
      activatable,
      isSubmenuTrigger,
      shortcut,
      forceOrder,
      forceScore,
      closeOnClick,
    })

    return unregister
  }, [
    registrationId,
    keywordsKey,
    groupContext?.groupId,
    disabled,
    activatable,
    isSubmenuTrigger,
    shortcut,
    forceOrder,
    forceScore,
    closeOnClick,
    store,
    forceMount,
    isCollectionRow,
  ])

  // Register DOM ref with store for scroll behavior
  React.useEffect(() => {
    if (!registrationId) return
    return store.registerItemRef(registrationId, ref)
  }, [registrationId, store])

  // Queue the row's width measurement with its surface (the List it's in
  // measures it, if it measures rows): from a layout effect, which runs
  // before the List's, so the List takes it in the same commit.
  const { rowWidth } = surface
  React.useLayoutEffect(() => {
    if (ref.current && registrationId) {
      return rowWidth.queue(ref.current, registrationId)
    }
  }, [rowWidth, registrationId])

  // Register onSelect handler if provided directly
  React.useEffect(() => {
    if (!onSelect || !registrationId) return
    return store.registerItemSelect(registrationId, onSelect)
    // oxlint-disable-next-line bazza/stable-callback-props -- the row parts take a consumer's `onSelect` through useStableCallback; the rest pass their own
  }, [registrationId, onSelect, store])

  // Use selectors to get derived state (using registrationId as identifier)
  const isHighlighted = store.useState('isHighlighted', registrationId)
  // One bitmask for the row's edges, and a boolean for its visibility, so a
  // keystroke only re-renders the rows whose answer changes.
  const storePosition = useRowPosition(store, positionId)
  const passesFilter = useStore(store, isVisibleSelector, registrationId)

  // Check if filtering is disabled (consumer handles filtering externally)
  const filterDisabled = store.isFilterDisabled()

  // When filterDisabled, consumer handles filtering so all items are visible.
  // A group hidden by the search hides every item in it, forceMount included.
  const isVisible =
    !groupContext?.hidden &&
    (forceMount || isCollectionRow || filterDisabled || passesFilter)

  // The row counts for positions while it shows: it leaves the registry in
  // the commit that hides it, so its neighbours take its edges in that commit
  // too, not one later when its element goes.
  React.useLayoutEffect(() => {
    if (!rowElement || isCollectionRow || !isVisible) return undefined
    return store.registerRow(rowId, rowElement, {
      kind: 'item',
      groupId: groupContext?.groupId,
    })
  }, [
    rowElement,
    rowId,
    isCollectionRow,
    isVisible,
    groupContext?.groupId,
    store,
  ])

  // A Collection row binds in the commit that renders it, element or not:
  // the element is usually attached through `ref` before layout effects run,
  // so the list's publish in the same commit sees it (`rowElement`, a state,
  // only arrives next commit). A row whose element attaches later (a lazy or
  // client-only `render`) or never (a `render` that drops the ref) still
  // binds, so navigation reaches it; when a late element lands, the store
  // works positions out again.
  const boundWithoutElementRef = React.useRef(false)
  React.useLayoutEffect(() => {
    if (!isCollectionRow || !isVisible) return undefined
    boundWithoutElementRef.current = ref.current === null
    return bindDataRow(store, registrationId, {
      elementRef: ref,
      groupId: groupContext?.groupId,
      disabled,
      closeOnClick,
      activatable,
      isSubmenuTrigger,
      shortcut,
    })
  }, [
    isCollectionRow,
    isVisible,
    registrationId,
    groupContext?.groupId,
    disabled,
    closeOnClick,
    activatable,
    isSubmenuTrigger,
    shortcut,
    store,
  ])

  React.useLayoutEffect(() => {
    if (!rowElement || !boundWithoutElementRef.current) return
    boundWithoutElementRef.current = false
    refreshDataRows(store)
  }, [rowElement, store])

  // Note: Scroll behavior is now handled by the store's setHighlightedId method.
  // It uses the registered DOM refs to call scrollIntoView when the element exists,
  // or falls back to onHighlightChange for virtualizer sync.

  // Event handlers
  const handleClick = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (preventedBeforePart(event)) return
      if (disabled) return
      if (activatable === false) return
      if (!registrationId) return

      event.preventDefault()

      // Call the registered onSelect handler via store
      const registeredHandler = store.context.itemSelects.get(registrationId)
      registeredHandler?.()

      // Notify consumer that selection occurred (for closing menus, etc.)
      onAfterSelect?.(registrationId)
    },
    // oxlint-disable-next-line bazza/stable-callback-props -- `usePopupMenuItem`'s own handler, memoised on its settings
    [disabled, activatable, store, registrationId, onAfterSelect],
  )

  const handlePointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault()
    },
    [],
  )

  const handlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (preventedBeforePart(event)) return
      if (disabled) return
      if (!registrationId) return

      // Don't highlight if aim guard is active at this depth (user is moving toward submenu)
      // Only block highlighting in the same menu where the trigger is located
      if (aimGuard) {
        const { aimGuardActiveRef, guardedDepthRef } = aimGuard
        if (aimGuardActiveRef.current && guardedDepthRef.current === depth)
          return
      }

      // Check if pointer has actually moved - prevents phantom highlights when
      // content shifts under a stationary pointer (e.g., search results changing)
      if (!store.shouldAllowPointerHighlight(event.clientX, event.clientY)) {
        return
      }

      // Highlight on hover (using registrationId as identifier)
      store.setHighlightedId(registrationId)
    },
    [disabled, aimGuard, depth, store, registrationId],
  )

  // Context value for child components
  const contextValue: ItemContextValue = React.useMemo(
    () => ({
      id: domId,
      highlighted: isHighlighted,
      disabled,
      shortcut,
    }),
    [domId, isHighlighted, disabled, shortcut],
  )

  // Register a custom select handler (for checkbox/radio items)
  const registerSelect = React.useCallback(
    (handler: (() => void) | undefined) => {
      if (!registrationId) return () => {}
      return store.registerItemSelect(registrationId, handler)
    },
    [store, registrationId],
  )

  const handlers = React.useMemo(
    () => ({
      onClick: handleClick,
      onPointerMove: handlePointerMove,
      onPointerDown: handlePointerDown,
    }),
    [handleClick, handlePointerMove, handlePointerDown],
  )

  const contextPositional = groupContext?.positional
  const positional = React.useMemo(
    () => ({
      first: contextPositional?.first ?? storePosition.first,
      last: contextPositional?.last ?? storePosition.last,
      firstInGroup:
        contextPositional?.firstInGroup ?? storePosition.firstInGroup,
      lastInGroup: contextPositional?.lastInGroup ?? storePosition.lastInGroup,
    }),
    [contextPositional, storePosition],
  )

  const groupDescriptionId = groupContext?.descriptionId
  const describedBy =
    groupDescriptionId && describedByProp
      ? `${groupDescriptionId} ${describedByProp}`
      : groupDescriptionId || describedByProp || undefined

  return {
    id: domId,
    storeId: registrationId,
    ref,
    rowRef: setRowElement,
    positional,
    isHighlighted,
    isVisible,
    describedBy,
    contextValue,
    handlers,
    registerSelect,
  }
}
