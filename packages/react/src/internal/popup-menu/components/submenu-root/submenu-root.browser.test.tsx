import { act, cleanup, render, screen } from '@testing-library/react'
import * as React from 'react'
import { expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import { markedElements, scrollLocked } from '../../layer/test-helpers.js'
import { LAYER_POPOVER } from '../../shell/layer-kinds-hover.js'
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

// A submenu hands its popup layer none of the props it doesn't take (UI-798):
// before, it spread them onto its layer's root, where a `triggerId` left it
// unplaced and `modal` locked the page's scroll behind a backdrop of its own.
it('hands its popup layer no prop it doesn’t take', async () => {
  function Menu(props: { leftover: Record<string, unknown> }) {
    return (
      <DropdownMenu.Root defaultOpen modal={false}>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>A</DropdownMenu.Item>
                  <DropdownMenu.Submenu
                    {...(props.leftover as DropdownMenu.Submenu.Props)}
                  >
                    <DropdownMenu.SubmenuTrigger data-testid="sub-trigger">
                      More
                    </DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Positioner>
                        <DropdownMenu.Popup data-testid="sub-popup">
                          <DropdownMenu.Surface>
                            <DropdownMenu.List>
                              <DropdownMenu.Item>B</DropdownMenu.Item>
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
        <span id="elsewhere">elsewhere</span>
      </DropdownMenu.Root>
    )
  }
  async function open(leftover: Record<string, unknown>) {
    render(<Menu leftover={leftover} />)
    await wait(100)
    await userEvent.hover(screen.getByTestId('sub-trigger'))
    await wait(300)
    const popup = screen.getByTestId('sub-popup')
    const { left, top } = popup.getBoundingClientRect()
    const seen = {
      open: popup.hasAttribute('data-open'),
      at: [Math.round(left), Math.round(top)],
      scrollLocked: scrollLocked(),
      marked: markedElements(),
    }
    cleanup()
    await wait(50)
    return seen
  }
  const plain = await open({})
  expect(plain.open).toBe(true)
  expect(plain.at).not.toEqual([0, 0])
  expect(plain.scrollLocked).toBe(false)
  for (const leftover of [
    { modal: true },
    { triggerId: 'elsewhere' },
    { defaultTriggerId: 'elsewhere' },
  ]) {
    expect(await open(leftover)).toEqual(plain)
  }
})
