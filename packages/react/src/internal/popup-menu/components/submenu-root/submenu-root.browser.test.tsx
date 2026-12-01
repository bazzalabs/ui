import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { expect, it } from 'vitest'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import { LAYER_POPOVER } from '../../shell/layer-kinds.js'
import { MenuRootLayer, useMenuRoot } from '../../shell/menu-root.js'

// A submenu's gate reads where focus goes from a focus guard's own focus
// event (its target), never the element focus left (its `relatedTarget`):
// our layer's end guard asks to be dismissed with it (UI-787)

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

/** A menu root on our own layer whose tree exempts `exempt` from dismissal. */
function Root(props: {
  exempt: React.RefObject<HTMLInputElement | null>
  children: React.ReactNode
}) {
  const root = useMenuRoot({
    open: undefined,
    defaultOpen: true,
    getDismissExemptElements: () => [props.exempt.current],
  })
  return (
    <MenuRootLayer
      root={root}
      kind={LAYER_POPOVER}
      overlay={{ modal: false }}
      menuType="dropdown"
      closeOnOutsidePress="pointerdown"
      componentName="test"
    >
      {props.children}
    </MenuRootLayer>
  )
}

it('closes a submenu as focus leaves an exempt element inside it for its end focus guard (focus-out)', async () => {
  const changes: string[] = []
  function Menu() {
    const exempt = React.useRef<HTMLInputElement>(null)
    return (
      <Root exempt={exempt}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Submenu
                    defaultOpen
                    onOpenChange={(open, details) =>
                      changes.push(`submenu: ${open} ${details.reason}`)
                    }
                  >
                    <DropdownMenu.SubmenuTrigger>
                      More
                    </DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Positioner>
                        <DropdownMenu.Popup data-testid="submenu-popup">
                          <input ref={exempt} data-testid="exempt" />
                          <DropdownMenu.Surface>
                            <DropdownMenu.List>
                              <DropdownMenu.Item>Row</DropdownMenu.Item>
                            </DropdownMenu.List>
                          </DropdownMenu.Surface>
                        </DropdownMenu.Popup>
                      </DropdownMenu.Positioner>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Submenu>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </Root>
    )
  }
  const view = render(<Menu />)
  await wait(100)
  const popup = screen.getByTestId('submenu-popup')
  expect(popup).toHaveAttribute('data-open')

  // The submenu layer's guard after its popup
  const portal = popup.closest('[data-layer-portal]') as HTMLElement
  const end = [...portal.querySelectorAll('[data-layer-focus-guard]')].find(
    (guard) =>
      guard.closest('[data-layer-portal]') === portal &&
      Boolean(
        popup.compareDocumentPosition(guard) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
  ) as HTMLElement
  const seen: string[] = []
  end.addEventListener('focusin', (event) =>
    seen.push(
      `${event.type} from ${(event.relatedTarget as Element | null)?.getAttribute('data-testid')}`,
    ),
  )
  screen.getByTestId('exempt').focus()
  await wait(50)
  // Its focusin's `relatedTarget` is the exempt element, which focus left
  act(() => end.focus())
  await wait(100)

  expect(seen).toEqual(['focusin from exempt'])
  expect(changes).toEqual(['submenu: false focus-out'])
  expect(popup).not.toHaveAttribute('data-open')
  view.unmount()
})
