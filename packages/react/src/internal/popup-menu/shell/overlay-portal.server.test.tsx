// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot } from './overlay-root.js'

// Rendering on a server: the portal finds its container in a layout
// effect, which a server doesn't run, so it renders nothing, open or kept
// mounted, and the positioner reads no DOM
it('renders nothing of an open popup on a server', () => {
  const html = renderToString(
    <OverlayRoot defaultOpen>
      <button type="button">trigger</button>
      <OverlayPortal keepMounted>
        <OverlayPositioner>
          <div>popup</div>
          <OverlayArrow />
        </OverlayPositioner>
      </OverlayPortal>
    </OverlayRoot>,
  )

  expect(html).toBe('<button type="button">trigger</button>')
})
