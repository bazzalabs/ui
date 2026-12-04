'use client'

import type * as React from 'react'
import {
  PopupBodyContent,
  PopupBodyProviders,
} from '../components/popup/popup-body.js'
import { useMenuSurfaceTier } from '../contexts/surface-tier-context.js'
import { useSubpageStackState } from '../hooks/use-subpage-stack-state.js'
import { type MenuRootLayerProps, MenuRootProviders } from './menu-root.js'

// ============================================================================
// Inline menu root
// ============================================================================
// A menu root drawn in place, with no popup layer: what the popup body
// provides around a popup's content (its surface id, its subpages, that its
// content is a popup's, its data-first data, and its subpage outlet after
// it), provided by the root around its children. No trigger, portal,
// positioner, popup or backdrop renders in it (the popup parts throw: no
// layer is around them), and nothing dismisses it: no focus trap, scroll
// lock, outside press or Escape. The member keeps it open: it passes
// `inline` to `useMenuRoot`, which holds the root open (every close a part
// asks for, an item press, stays a request no consumer hears) and listens
// for no outside press.

export interface MenuRootInlineProps
  extends Omit<
    MenuRootLayerProps,
    'kind' | 'overlay' | 'onBaseUIOpenChange' | 'beside' | 'children'
  > {
  children: React.ReactNode
}

/**
 * A menu root's providers (`MenuRootProviders`, marked `inline`) around the
 * popup body's providers and content, with no popup layer.
 */
export function MenuRootInline(props: MenuRootInlineProps) {
  const { children, ...providers } = props
  return (
    <MenuRootProviders {...providers} inline>
      <InlineBody>{children}</InlineBody>
    </MenuRootProviders>
  )
}

/** The popup body's contexts and subpage outlet, around the root's content. */
function InlineBody(props: { children: React.ReactNode }) {
  // The root level's surface id: its popup's, which its Surface has too.
  const { surfaceId, store } = useMenuSurfaceTier()
  const subpages = useSubpageStackState({ surfaceId, store })
  return (
    <PopupBodyProviders surfaceId={surfaceId} subpages={subpages}>
      <PopupBodyContent>{props.children}</PopupBodyContent>
    </PopupBodyProviders>
  )
}
