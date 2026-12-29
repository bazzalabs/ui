'use client'

import { Toggle } from '@base-ui/react/toggle'
import { useTheme } from 'next-themes'
import { useSyncExternalStore } from 'react'
import { Icon } from './icons'

const never = () => () => {}

/** Switches between light and dark. Until a reader does, the site follows their system. */
export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme()
  // The server can't know the theme, so it's in the markup only after hydration.
  const hydrated = useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
  return (
    <Toggle
      className="bar-button theme-switch"
      aria-label="Dark theme"
      pressed={hydrated && resolvedTheme === 'dark'}
      onPressedChange={(dark) => setTheme(dark ? 'dark' : 'light')}
    >
      {/* By the page's theme: the landing page's header is dark over its dark band in either one. */}
      <Icon name="sun" className="[:root.dark_&]:hidden" />
      <Icon name="moon" className="hidden [:root.dark_&]:block" />
    </Toggle>
  )
}
