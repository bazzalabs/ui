import type {
  AsyncLoaderFetchStatus,
  AsyncLoaderLoadingPhase,
  AsyncLoaderResult,
  AsyncLoaderStatus,
} from '../internal/popup-menu/index.js'

// An SWR result as an async loader's result.
// No `'use client'`: a pure function, which a Server Component can call too
// (UI-751).

/**
 * SWR result shape (subset of SWRResponse).
 * This allows the adapter to work without requiring `swr` as a dependency.
 */
export interface SWRResult<TData, TError = Error> {
  data: TData | undefined
  error: TError | undefined
  isLoading?: boolean
  isValidating: boolean
  isPaused?: boolean
  mutate: (...args: unknown[]) => unknown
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
 * Converts an SWR result to an AsyncLoaderResult.
 */
export function toAsyncLoaderResultFromSWR<TData, TError = Error>(
  result: SWRResult<TData, TError>,
): AsyncLoaderResult<TData, SWRResult<TData, TError>> {
  const normalizedError = toError(result.error)
  const hasData = result.data !== undefined

  const fetchStatus: AsyncLoaderFetchStatus = result.isPaused
    ? 'paused'
    : result.isValidating
      ? 'fetching'
      : 'idle'

  const isFetching = fetchStatus === 'fetching'
  const isInitialLoading =
    result.isLoading ?? (isFetching && !hasData && normalizedError == null)
  const isRefetching = isFetching && !isInitialLoading

  const status: AsyncLoaderStatus = normalizedError
    ? 'error'
    : hasData
      ? 'success'
      : isInitialLoading || isFetching
        ? 'pending'
        : 'idle'

  const loadingPhase: AsyncLoaderLoadingPhase = isInitialLoading
    ? 'initial'
    : isRefetching
      ? 'background'
      : 'none'

  return {
    data: result.data,
    raw: result,
    source: 'swr',
    error: normalizedError,
    status,
    fetchStatus,
    loadingPhase,
    isLoading: isInitialLoading,
    isFetching,
    isInitialLoading,
    isRefetching,
    isPending: status === 'pending',
    isSuccess: status === 'success',
    isError: status === 'error',
    isPaused: fetchStatus === 'paused',
    hasData,
    hasFetched:
      hasData || normalizedError != null || isInitialLoading || isRefetching,
    refetch: () => result.mutate(),
  }
}
