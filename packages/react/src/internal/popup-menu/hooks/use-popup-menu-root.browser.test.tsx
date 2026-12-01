import { act, render } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { expect, it } from 'vitest'
import { REASONS } from '../../../utils/events/index.js'
import { LAYER_POPOVER } from '../shell/layer-kinds-hover.js'
import {
  MenuRootLayer,
  type MenuRootSetup,
  useMenuRoot,
} from '../shell/menu-root.js'
import { useMenuElement } from './use-menu-element.js'

// The root's gate reads a focus-out's destination as a node of any window
// (`isNode`, never `instanceof Node`): a popup of the tree portaled into an
// iframe's document has that window's classes (UI-781, UI-787)

function ForeignPopup(props: { container: HTMLElement }) {
  const register = useMenuElement('popup')
  return createPortal(
    <div ref={register}>
      <button type="button" data-testid="foreign-button">
        in the iframe
      </button>
    </div>,
    props.container,
  )
}

it('takes focus moving into one of its popups in another window as staying in the tree: no close', async () => {
  const frame = document.body.appendChild(document.createElement('iframe'))
  const frameDocument = frame.contentDocument as Document
  const changes: string[] = []
  let root: MenuRootSetup | null = null
  function Root() {
    const setup = useMenuRoot({
      open: undefined,
      defaultOpen: true,
      onOpenChange: (open: boolean, details: { reason: string }) =>
        changes.push(`${open} ${details.reason}`),
    })
    root = setup
    return (
      <MenuRootLayer
        root={setup}
        kind={LAYER_POPOVER}
        overlay={{ modal: false }}
        menuType="dropdown"
        closeOnOutsidePress="pointerdown"
        componentName="test"
      >
        <ForeignPopup container={frameDocument.body} />
      </MenuRootLayer>
    )
  }
  const view = render(<Root />)
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
  const button = frameDocument.querySelector(
    '[data-testid="foreign-button"]',
  ) as HTMLElement
  expect(button instanceof Node).toBe(false)

  const frameWindow = frameDocument.defaultView as Window & typeof globalThis
  const into = new frameWindow.FocusEvent('focusout', { relatedTarget: button })
  act(() => {
    ;(root as MenuRootSetup | null)?.handleOpenChange(
      false,
      REASONS.focusOut,
      into,
    )
  })
  expect(changes).toEqual([])
  expect((root as MenuRootSetup | null)?.store.select('open')).toBe(true)

  // Focus leaving the tree still closes it
  const away = new frameWindow.FocusEvent('focusout', {
    relatedTarget: frameDocument.body,
  })
  act(() => {
    ;(root as MenuRootSetup | null)?.handleOpenChange(
      false,
      REASONS.focusOut,
      away,
    )
  })
  expect(changes).toEqual(['false focus-out'])
  view.unmount()
  frame.remove()
})
