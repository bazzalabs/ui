// ============================================================================
// Base UI direction adapter
// ============================================================================
// The positioners place a popup on its logical sides (`inline-start`,
// `inline-end`) in the text direction a consumer's Base UI
// `DirectionProvider` gives. This module is the one place the menu family
// reads it from Base UI (UI-701); see "Layers" in packages/react/AGENTS.md.

export { useDirection } from '@base-ui/react/direction-provider'
