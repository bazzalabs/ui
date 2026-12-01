'use client'

import type * as React from 'react'
import type {
  InitialQueryBehavior,
  LoaderComponentProps,
  NodeDef,
  QueryLoaderConfig,
  StaticLoaderConfig,
} from '../internal/popup-menu/index.js'
import {
  type TanStackQueryResult,
  toAsyncLoaderResult,
} from './tanstack-query-result.js'

// ============================================================================
// TanStack Query Adapter
// ============================================================================

// Re-exported for the tests and older imports; the entry exports them from
// './tanstack-query-result.js'.
export { type TanStackQueryResult, toAsyncLoaderResult }

/**
 * Props for creating a static loader component.
 */
export interface CreateStaticLoaderProps {
  /**
   * Hook that returns a TanStack Query result.
   * This hook will be called inside the loader component.
   */
  useQuery: () => TanStackQueryResult<NodeDef[]>

  /**
   * When to trigger the loader:
   * - 'eager': Load when root menu opens
   * - 'lazy': Load when submenu opens (default)
   */
  loadStrategy?: 'eager' | 'lazy'
}

/**
 * Creates a static loader configuration for use with async menus.
 * The hook is called inside a component, so it follows React's rules of hooks.
 *
 * @example
 * ```tsx
 * const recentFilesLoader = createStaticLoader({
 *   useQuery: () => useQuery({
 *     queryKey: ['recent-files'],
 *     queryFn: fetchRecentFiles,
 *     staleTime: 5 * 60 * 1000,
 *   }),
 * })
 *
 * // Use in submenu
 * {
 *   kind: 'submenu',
 *   value: 'Recent Files',
 *   asyncNodes: {
 *     ...recentFilesLoader,
 *     loadStrategy: 'eager',
 *   },
 *   render: ...
 * }
 * ```
 */
export function createStaticLoader(
  props: CreateStaticLoaderProps,
): StaticLoaderConfig {
  const { useQuery, loadStrategy } = props

  const Loader: React.FC<LoaderComponentProps> = ({ children }) => {
    const result = useQuery()
    return <>{children(toAsyncLoaderResult(result))}</>
  }

  return {
    type: 'static',
    Loader,
    loadStrategy,
  }
}

/**
 * Props for creating a query loader component.
 */
export interface CreateQueryLoaderProps {
  /**
   * Hook that returns a TanStack Query result based on the search query.
   * This hook will be called inside the loader component with the current query.
   */
  useQuery: (
    query: string,
    options?: { enabled: boolean },
  ) => TanStackQueryResult<NodeDef[]>
  /**
   * Minimum query length before fetching.
   * @default 1
   */
  minQueryLength?: number
  /**
   * Initial query behavior before user input reaches minQueryLength.
   * Defaults to fetching with an empty query.
   */
  initialQueryBehavior?: InitialQueryBehavior | false
  /**
   * @deprecated Use `initialQueryBehavior` instead.
   */
  initialQuery?: string
  /**
   * When to trigger the loader:
   * - 'eager': Load when root menu opens (good for deep search)
   * - 'lazy': Load when submenu opens (default)
   * @default 'lazy'
   */
  loadStrategy?: 'eager' | 'lazy'
  /**
   * What to show when query is below minQueryLength.
   * @default 'empty'
   */
  belowMinBehavior?: 'empty' | 'placeholder'
  /**
   * Placeholder nodes shown when query is below minQueryLength.
   */
  placeholderNodes?: NodeDef[]
  /**
   * Milliseconds to wait after the search stops changing before passing it to
   * the loader. While waiting, the loader counts as fetching, so the menu
   * doesn't show "no results" or treat the search as finished too early.
   * @default 0
   */
  debounce?: number
}

/**
 * Creates a query loader configuration for use with async menus.
 * The loader will re-fetch when the search query changes.
 *
 * @example
 * ```tsx
 * const searchLoader = createQueryLoader({
 *   useQuery: (query, options) => useQuery({
 *     queryKey: ['search', query],
 *     queryFn: () => searchItems(query),
 *     enabled: options?.enabled,
 *   }),
 *   minQueryLength: 2,
 * })
 *
 * // Use in submenu
 * {
 *   kind: 'submenu',
 *   value: 'Search',
 *   includeInDeepSearch: true,
 *   asyncNodes: searchLoader,
 *   render: ...
 * }
 * ```
 */
export function createQueryLoader(
  props: CreateQueryLoaderProps,
): QueryLoaderConfig {
  const {
    useQuery,
    minQueryLength = 1,
    initialQueryBehavior,
    initialQuery,
    loadStrategy,
    belowMinBehavior = 'empty',
    placeholderNodes,
    debounce,
  } = props

  const resolvedInitialQueryBehavior: InitialQueryBehavior | false =
    initialQueryBehavior !== undefined
      ? initialQueryBehavior
      : initialQuery !== undefined
        ? { value: initialQuery, loadWhen: 'needed' }
        : { value: '', loadWhen: 'needed' }

  const Loader: React.FC<LoaderComponentProps> = ({
    query,
    enabled,
    children,
  }) => {
    const isEnabled =
      enabled ??
      (query.length >= minQueryLength || resolvedInitialQueryBehavior !== false)
    const result = useQuery(query, { enabled: isEnabled })
    return <>{children(toAsyncLoaderResult(result))}</>
  }

  return {
    type: 'query',
    Loader,
    minQueryLength,
    initialQueryBehavior: resolvedInitialQueryBehavior,
    initialQuery,
    loadStrategy,
    belowMinBehavior,
    placeholderNodes,

    debounce,
  }
}

/**
 * Creates a loader component that wraps a TanStack Query hook.
 * This is a lower-level utility for custom loader implementations.
 *
 * @example
 * ```tsx
 * const MyLoader = createLoaderComponent((query) =>
 *   useQuery({
 *     queryKey: ['items', query],
 *     queryFn: () => fetchItems(query),
 *   })
 * )
 * ```
 */
export function createLoaderComponent(
  useQueryFn: (query: string) => TanStackQueryResult<NodeDef[]>,
): React.FC<LoaderComponentProps> {
  return function TanStackLoader({ query, children }) {
    const result = useQueryFn(query)
    return <>{children(toAsyncLoaderResult(result))}</>
  }
}
