'use client'

// ============================================================================
// Base UI composite adapter
// ============================================================================
// Whether a part renders inside a Base UI composite (a `Toolbar`, a
// `Menubar`, a `ToggleGroup`, …), whose roving focus owns its items'
// `tabIndex` (UI-810). Base UI publishes no hook for it, and its
// `CompositeRootContext` isn't in its `exports`: `useButton`, through its
// `internals/use-button` entry, is the one export that reads it. It leaves
// `tabIndex` out of a button's props inside a composite and sets it outside
// one (`useFocusableWhenDisabled`), so that's what this reads. Undocumented,
// and can change in any release: the menu family reads a composite only here
// (see "Layers" in packages/react/AGENTS.md).

// oxlint-disable-next-line no-restricted-imports -- the composite adapter (UI-810): the only export that reads Base UI's `CompositeRootContext`
import { useButton } from '@base-ui/react/internals/use-button'
import * as React from 'react'

/**
 * Whether a Base UI composite root is above the caller, as Base UI's own
 * buttons tell (`useButton`'s `composite`).
 */
export function useInBaseUIComposite(): boolean {
  // Its element is never attached: only its props are read
  const { getButtonProps } = useButton()
  return React.useMemo(
    () => !('tabIndex' in getButtonProps()),
    [getButtonProps],
  )
}
