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
      <Icon name="sun" className="dark:hidden" />
      <Icon name="moon" className="hidden dark:block" />
    </Toggle>
  )
}
