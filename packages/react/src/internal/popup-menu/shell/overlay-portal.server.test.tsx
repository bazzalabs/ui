// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayArrow, OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot } from './overlay-root.js'
import { OverlayTrigger } from './overlay-trigger.js'

// Rendering on a server: the portal finds its container in a layout
// effect, which a server doesn't run, so it renders nothing, open or kept
// mounted, and the positioner and the layer read no DOM. The trigger
// renders as it will hydrate: no trigger is noted yet, so it isn't the one
// the popup opened from (`aria-expanded` false, no `aria-controls`)
it('renders only the trigger of an open popup on a server', () => {
  const html = renderToString(
    <OverlayRoot defaultOpen modal>
      <OverlayTrigger>trigger</OverlayTrigger>
      <OverlayPortal keepMounted>
        <OverlayPositioner>
          <OverlayPopup>popup</OverlayPopup>
          <OverlayArrow />
        </OverlayPositioner>
      </OverlayPortal>
    </OverlayRoot>,
  )

  expect(html).toMatch(
    /^<button type="button" tabindex="0" id="[^"]+" data-base-ui-click-trigger="" aria-haspopup="dialog" aria-expanded="false">trigger<\/button>$/,
  )
})
