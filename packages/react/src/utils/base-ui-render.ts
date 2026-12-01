// ============================================================================
// Base UI render adapter
// ============================================================================
// The menu family renders its parts with Base UI's `useRender` and merges
// props and event handlers with its `mergeProps` (which gives each event
// `preventBaseUIHandler()`, so a Base UI component passed as `render` honours
// a skip). This module is the one place the family imports them from Base UI
// (UI-701): every part imports them from here, and the lint rule in "Layers"
// (packages/react/AGENTS.md) keeps every other menu-family module off
// `@base-ui/react`. Replacing them with our own swaps this module alone.

export { makeEventPreventable, mergeProps } from '@base-ui/react/merge-props'
export { useRender } from '@base-ui/react/use-render'
