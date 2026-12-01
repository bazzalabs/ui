'use client'

import type * as React from 'react'
import type {
  InitialQueryBehavior,
  LoaderComponentProps,
  NodeDef,
  QueryLoaderConfig,
  StaticLoaderConfig,
} from '../internal/popup-menu/index.js'
import { type SWRResult, toAsyncLoaderResultFromSWR } from './swr-result.js'

// ============================================================================
// SWR Adapter
// ============================================================================

// Re-exported for the tests and older imports; the entry exports them from
// './swr-result.js'.
export { type SWRResult, toAsyncLoaderResultFromSWR }

/**
 * Props for creating a static SWR loader component.
 */
export interface CreateSWRStaticLoaderProps {
  /** Hook that returns an SWR result. */
  useSWR: () => SWRResult<NodeDef[]>

  /**
   * When to trigger the loader:
   * - 'eager': Load when root menu opens
   * - 'lazy': Load when submenu opens (default)
   */
  loadStrategy?: 'eager' | 'lazy'
}

/**
 * Creates a static loader configuration backed by SWR.
 */
export function createSWRStaticLoader(
  props: CreateSWRStaticLoaderProps,
): StaticLoaderConfig {
  const { useSWR, loadStrategy } = props

  const Loader: React.FC<LoaderComponentProps> = ({ children }) => {
    const result = useSWR()
    return <>{children(toAsyncLoaderResultFromSWR(result))}</>
  }

  return {
    type: 'static',
    Loader,
    loadStrategy,
  }
}

/**
 * Props for creating a query SWR loader component.
 */
export interface CreateSWRQueryLoaderProps {
  /**
   * Hook that returns an SWR result based on the search query.
   * `options.enabled` can be used to derive a `null` key and disable fetching.
   */
  useSWR: (
    query: string,
    options?: { enabled: boolean },
  ) => SWRResult<NodeDef[]>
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
 * Creates a query loader configuration backed by SWR.
 */
export function createSWRQueryLoader(
  props: CreateSWRQueryLoaderProps,
): QueryLoaderConfig {
  const {
    useSWR,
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
    const result = useSWR(query, { enabled: isEnabled })
    return <>{children(toAsyncLoaderResultFromSWR(result))}</>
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
 * Creates a loader component that wraps an SWR hook.
 */
export function createSWRLoaderComponent(
  useSWRFn: (query: string) => SWRResult<NodeDef[]>,
): React.FC<LoaderComponentProps> {
  return function SWRLoader({ query, children }) {
    const result = useSWRFn(query)
    return <>{children(toAsyncLoaderResultFromSWR(result))}</>
  }
}
