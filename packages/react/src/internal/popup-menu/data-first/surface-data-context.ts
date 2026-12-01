'use client'

import * as React from 'react'
import type { DataSurfaceContextValue } from './context.js'

/**
 * A data-first Surface's data (its content, its root loader, its deep search
 * and filter), provided by the Surface around its content next to the
 * published `DataSurfaceContext`, with the same value: `null` outside a
 * data-first Surface. Unpublished, so a consumer's own provider of the
 * published context doesn't reach the parts below it. Its value changes
 * with the Surface's props, in the render that changes them.
 */
export const SurfaceDataContext =
  /* @__PURE__ */ React.createContext<DataSurfaceContextValue | null>(null)

if (process.env.NODE_ENV !== 'production') {
  SurfaceDataContext.displayName = 'SurfaceDataContext'
}

/** The data-first Surface a part renders in, or `null` outside one. */
export function useMaybeSurfaceData(): DataSurfaceContextValue | null {
  return React.useContext(SurfaceDataContext)
}

/** The data-first Surface a part renders in. Throws outside one. */
export function useSurfaceData(): DataSurfaceContextValue {
  const data = React.useContext(SurfaceDataContext)
  if (!data) {
    throw new Error(
      'useDataSurfaceContext must be used within a DataSurface component',
    )
  }
  return data
}
