'use client'

import { useCallback, useSyncExternalStore } from 'react'

/** Whether a media query matches. False on the server and while hydrating. */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  )
}

export const useReducedMotion = () =>
  useMedia('(prefers-reduced-motion: reduce)')
