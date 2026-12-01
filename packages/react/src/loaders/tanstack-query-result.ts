import type {
  AsyncLoaderFetchStatus,
  AsyncLoaderLoadingPhase,
  AsyncLoaderResult,
  AsyncLoaderStatus,
} from '../internal/popup-menu/index.js'

// A TanStack Query result as an async loader's result.
// No `'use client'`: a pure function, which a Server Component can call too
// (UI-751).

/**
 * TanStack Query result shape (subset of UseQueryResult).
 * This allows the adapter to work without requiring @tanstack/react-query as a dependency.
 */
export interface TanStackQueryResult<TData, TError = Error> {
  /** TanStack status (`pending` | `error` | `success`) */
  status?: 'pending' | 'error' | 'success'

  /** TanStack fetch status (`fetching` | `paused` | `idle`) */
  fetchStatus?: 'fetching' | 'paused' | 'idle'

  data: TData | undefined
  error: TError | null | undefined

  /** v5: true when first fetch is in-flight */
  isLoading?: boolean

  /** v5: true when status is pending */
  isPending?: boolean

  /** true when status is success */
  isSuccess?: boolean

  /** true when status is error */
  isError?: boolean

  /** true while any fetch is in-flight */
  isFetching?: boolean

  /** true while background refetch is in-flight */
  isRefetching?: boolean

  /** true when fetch is paused */
  isPaused?: boolean

  /** true once query has fetched at least once */
  isFetched?: boolean

  refetch: () => unknown
}

function toError(error: unknown): Error | null {
  if (error == null) {
    return null
  }

  if (error instanceof Error) {
    return error
  }

  return new Error(String(error))
}

/**
 * Converts a TanStack Query result to an AsyncLoaderResult.
 * Use this to wrap your useQuery hook result.
 *
 * @example
 * ```tsx
 * function MyLoader({ query, children }) {
 *   const result = useQuery({
 *     queryKey: ['items', query],
 *     queryFn: () => fetchItems(query),
 *   })
 *   return children(toAsyncLoaderResult(result))
 * }
 * ```
 */
export function toAsyncLoaderResult<TData, TError = Error>(
  result: TanStackQueryResult<TData, TError>,
): AsyncLoaderResult<TData, TanStackQueryResult<TData, TError>> {
  const hasData = result.data !== undefined

  const fetchStatus: AsyncLoaderFetchStatus = result.fetchStatus
    ? result.fetchStatus
    : result.isPaused
      ? 'paused'
      : result.isFetching || result.isLoading
        ? 'fetching'
        : 'idle'

  const isFetching = fetchStatus === 'fetching'

  const status: AsyncLoaderStatus = result.status
    ? result.status
    : result.isError
      ? 'error'
      : result.isSuccess || hasData
        ? 'success'
        : result.isPending || result.isLoading || isFetching
          ? 'pending'
          : 'idle'

  const isPending = result.isPending ?? status === 'pending'
  const isSuccess = result.isSuccess ?? status === 'success'
  const isError = result.isError ?? status === 'error'
  const isInitialLoading = result.isLoading ?? (isPending && isFetching)
  const isRefetching = result.isRefetching ?? (isFetching && !isInitialLoading)
  const isPaused = result.isPaused ?? fetchStatus === 'paused'
  const hasFetched =
    result.isFetched ??
    (isSuccess || isError || isInitialLoading || isRefetching)

  const loadingPhase: AsyncLoaderLoadingPhase = isInitialLoading
    ? 'initial'
    : isRefetching
      ? 'background'
      : 'none'

  return {
    data: result.data,
    raw: result,
    source: 'tanstack-query',
    error: toError(result.error),
    status,
    fetchStatus,
    loadingPhase,
    isLoading: isInitialLoading,
    isFetching,
    isInitialLoading,
    isRefetching,
    isPending,
    isSuccess,
    isError,
    isPaused,
    hasData,
    hasFetched,
    refetch: result.refetch,
  }
}
