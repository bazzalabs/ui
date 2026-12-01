// ============================================================================
// Async Menu Adapters
// ============================================================================
// Adapters for integrating async data libraries with async menus.

// SWR Adapter
export {
  type CreateSWRQueryLoaderProps,
  type CreateSWRStaticLoaderProps,
  createSWRLoaderComponent,
  createSWRQueryLoader,
  createSWRStaticLoader,
} from './swr.js'
export {
  type SWRResult,
  toAsyncLoaderResultFromSWR,
} from './swr-result.js'
// TanStack Query Adapter
export {
  type CreateQueryLoaderProps,
  type CreateStaticLoaderProps,
  createLoaderComponent,
  createQueryLoader,
  createStaticLoader,
} from './tanstack-query.js'
export {
  type TanStackQueryResult,
  toAsyncLoaderResult,
} from './tanstack-query-result.js'
// Vanilla Adapter (no external dependencies)
export {
  type CreateVanillaQueryLoaderProps,
  type CreateVanillaStaticLoaderProps,
  createVanillaQueryLoader,
  createVanillaStaticLoader,
} from './vanilla.js'
