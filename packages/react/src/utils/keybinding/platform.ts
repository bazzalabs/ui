'use client'

import * as React from 'react'
import { isApplePlatform } from './apple-platform.js'

type Platform = 'apple' | 'other'
/**
 * Returns the current platform while keeping the first client render aligned with
 * SSR. Without an override, this starts as "other" and corrects to "apple" after
 * mount when appropriate, avoiding hydration mismatches.
 */
export function usePlatform(override?: Platform): Platform {
  const [platform, setPlatform] = React.useState<Platform>('other')

  React.useEffect(() => {
    if (override === undefined && isApplePlatform()) {
      setPlatform('apple')
    }
  }, [override])

  return override ?? platform
}
