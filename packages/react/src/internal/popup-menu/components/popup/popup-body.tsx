'use client'

import * as React from 'react'
import type { ComponentRenderFn } from '../../../../utils/types.js'
import { PopupSurfaceIdContext } from '../../contexts/popup-surface-id-context.js'
import { SubpageHostContext } from '../../contexts/subpage-host-context.js'
import { SubpageStackContext } from '../../contexts/subpage-stack-context.js'
import type { MenuSurfaceTier } from '../../contexts/surface-tier-context.js'
import {
  DataPopupProvider,
  SubpageOutlet,
} from '../../data-first/data-subpages.js'
import { useCloseInOneFrame } from '../../hooks/use-close-in-one-frame.js'
import { useMenuElement, usePressClaim } from '../../hooks/use-menu-element.js'
import {
  type UseSubpageStackStateReturn,
  useSubpageStackState,
} from '../../hooks/use-subpage-stack-state.js'

// ============================================================================
// The popup body: what every popup part shares, whatever Base UI part it
// renders (`PopupMenu.Popup` a popover's, `CommandMenu.Popup` a dialog's)
// ============================================================================

export interface PopupBody {
  /** The popup's subpages, and the published `SubpageStackContext` value. */
  readonly subpages: UseSubpageStackStateReturn
  /** Registers the popup element as the tree's (`ElementRegistry`). */
  readonly registerPopup: React.RefCallback<Element>
  /** Completes a close with nothing to animate in the frame it closes. */
  readonly observeClose: (element: Element | null) => void
  /** The popup's `onPointerDownCapture`: claims the press for its tree. */
  readonly claimPress: React.PointerEventHandler<HTMLElement>
}

/**
 * What a popup part does as its level's popup, whatever its Base UI part:
 * keeps its subpages (`useSubpageStackState`), registers its element with
 * the tree, completes a close in one frame (`useCloseInOneFrame`) and
 * claims the presses on it. The part merges `registerPopup` and
 * `observeClose` into its element's ref, passes `claimPress` as its
 * `onPointerDownCapture`, and renders its Base UI part in `PopupBodyProviders`
 * with `PopupBodyContent` as its children.
 */
export function usePopupBody(
  tier: MenuSurfaceTier | null,
  surfaceId: string,
  onPointerDownCapture: React.PointerEventHandler<HTMLElement> | undefined,
): PopupBody {
  const subpages = useSubpageStackState({
    surfaceId,
    store: tier?.store ?? null,
  })
  // With nothing to animate, the close completes in the frame it closes.
  const observeClose = useCloseInOneFrame(tier)
  const registerPopup = useMenuElement('popup', surfaceId)
  const claimPress = usePressClaim(onPointerDownCapture)
  return { subpages, registerPopup, observeClose, claimPress }
}

/**
 * The contexts a popup provides around its Base UI part: its surface id
 * (published `PopupSurfaceIdContext`), its subpages (published
 * `SubpageStackContext`), that its content is a popup's
 * (`SubpageHostContext`), and its data-first data (published
 * `DataPopupContext`).
 */
export function PopupBodyProviders(props: {
  surfaceId: string
  subpages: UseSubpageStackStateReturn
  children: React.ReactNode
}) {
  const { surfaceId, subpages, children } = props
  return (
    <PopupSurfaceIdContext.Provider value={surfaceId}>
      <SubpageStackContext.Provider value={subpages.subpageStackContextValue}>
        <SubpageHostContext.Provider value={surfaceId}>
          <DataPopupProvider>{children}</DataPopupProvider>
        </SubpageHostContext.Provider>
      </SubpageStackContext.Provider>
    </PopupSurfaceIdContext.Provider>
  )
}

/** A popup's content: the consumer's, then the popup's subpage outlet. */
export function PopupBodyContent(props: { children: React.ReactNode }) {
  return (
    <>
      {props.children}
      <SubpageOutlet />
    </>
  )
}

/**
 * A popup part's `className` and `render` for its Base UI part: a function
 * the consumer passed is called with the Base UI part's state and the
 * popup's own (`toState`).
 */
export function usePopupStateProps<BaseState, State>(
  className: string | ((state: State) => string) | undefined,
  render:
    | React.ReactElement
    | ComponentRenderFn<React.HTMLAttributes<HTMLElement>, State>
    | undefined,
  toState: (baseState: BaseState) => State,
) {
  const resolvedClassName = React.useMemo(() => {
    if (typeof className === 'function') {
      return (baseState: BaseState) => className(toState(baseState))
    }
    return className
  }, [className, toState])

  const resolvedRender = React.useMemo(() => {
    if (typeof render === 'function') {
      return (
        popupProps: React.HTMLAttributes<HTMLElement>,
        baseState: BaseState,
      ) => render(popupProps, toState(baseState))
    }
    return render
  }, [render, toState])

  return { className: resolvedClassName, render: resolvedRender }
}
