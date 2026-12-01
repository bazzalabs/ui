import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import type * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../../test/browser.js'
import { PopupMenuItem } from '../components/item/item.js'
import { PopupMenuList } from '../components/list/list.js'
import { PopupMenuPopup } from '../components/popup/popup.js'
import { PopupMenuPortal } from '../components/portal/portal.js'
import { PopupMenuPositioner } from '../components/positioner/positioner.js'
import { PopupMenuSurface } from '../components/surface/surface.js'
import { usePressClaim } from '../hooks/use-menu-element.js'
import { LAYER_POPOVER } from './layer-kinds.js'
import { MenuRootLayer, useMenuRoot } from './menu-root.js'
import type {
  AnyOverlayKind,
  OverlayKind,
  OverlayParts,
  OverlayRootProps,
} from './overlay-shell.js'

// What a menu tree tells its root's popup layer of a press outside its
// popups (UI-784, from UI-774's `treeElements`): an element it exempts (a
// SuggestionMenu's host input) and a press one of its parts claims outside
// the popup's React tree. Base UI's popover first (the members' before
// UI-784…UI-795, as a kind of this test's own since UI-798 took it from
// the engine), then our own layer (`LAYER_POPOVER`) must match it.

/** Base UI's popover as a popup layer kind: the reference. */
const BASE_UI_POPOVER: OverlayKind = {
  name: 'popover',
  Root: Popover.Root as unknown as React.ComponentType<OverlayRootProps>,
  parts: {
    Portal: Popover.Portal as unknown as OverlayParts['Portal'],
    Positioner: Popover.Positioner as unknown as OverlayParts['Positioner'],
    Popup: Popover.Popup as unknown as OverlayParts['Popup'],
  },
}

let changes: string[] = []

const anchor = {
  getBoundingClientRect: () => DOMRect.fromRect({ x: 100, y: 100 }),
}

/** A button outside the popup whose presses the tree claims. */
function Claimed() {
  const onPointerDownCapture = usePressClaim(undefined)
  return createPortal(
    <button
      type="button"
      data-testid="claimed"
      style={{ position: 'fixed', top: 400, left: 20 }}
      onPointerDownCapture={onPointerDownCapture}
    >
      claimed
    </button>,
    document.body,
  )
}

function Menu(props: { kind: AnyOverlayKind }) {
  const root = useMenuRoot({
    open: undefined,
    defaultOpen: true,
    closeOnOutsidePress: 'pointerdown',
    getDismissExemptElements: () => [screen.queryByTestId('exempt')],
    onOpenChange: (open: boolean, details: { reason: string }) => {
      changes.push(`${open} ${details.reason}`)
    },
  })
  return (
    <MenuRootLayer
      root={root}
      kind={props.kind}
      overlay={{ modal: false }}
      virtualAnchor={anchor}
      menuType="context"
      closeOnOutsidePress="pointerdown"
      beside={<Claimed />}
    >
      <PopupMenuPortal>
        <PopupMenuPositioner>
          <PopupMenuPopup data-testid="popup">
            <PopupMenuSurface>
              <PopupMenuList>
                <PopupMenuItem>A</PopupMenuItem>
              </PopupMenuList>
            </PopupMenuSurface>
          </PopupMenuPopup>
        </PopupMenuPositioner>
      </PopupMenuPortal>
    </MenuRootLayer>
  )
}

const settle = () =>
  act(async () => {
    for (let index = 0; index < 3; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

/** Whether the menu is still open after a press on `id`, and its changes. */
async function pressOn(kind: AnyOverlayKind, id: string) {
  changes = []
  await resetBrowserPointer()
  const view = render(
    <>
      <button
        type="button"
        data-testid="exempt"
        style={{ position: 'fixed', top: 450, left: 20 }}
      >
        exempt
      </button>
      <button
        type="button"
        data-testid="outside"
        style={{ position: 'fixed', top: 500, left: 20 }}
      >
        outside
      </button>
      <Menu kind={kind} />
    </>,
  )
  await settle()
  const opened = screen.queryByTestId('popup') !== null
  await userEvent.click(screen.getByTestId(id))
  await settle()
  const result = {
    opened,
    open: screen.queryByTestId('popup')?.hasAttribute('data-open') ?? false,
    changes: [...changes],
  }
  view.unmount()
  await settle()
  return result
}

describe('a press outside the popups, as the menu tree tells its layer', () => {
  it.each([
    ['on an element the tree exempts: it stays open', 'exempt', true],
    // The press isn't an outside press, but the focus it takes is a
    // focus-out, which closes it
    [
      'on an element outside the popup’s React tree whose press the tree claims: the focus it takes closes it',
      'claimed',
      ['false focus-out'],
    ],
    ['anywhere else: it closes', 'outside', ['false outside-press']],
  ] as const)('%s', async (_, id, closes) => {
    const today = await pressOn(BASE_UI_POPOVER, id)
    expect(today).toMatchObject({ opened: true, open: closes === true })
    expect(today.changes).toEqual(closes === true ? [] : closes)
    expect(await pressOn(LAYER_POPOVER, id)).toEqual(today)
  })
})
