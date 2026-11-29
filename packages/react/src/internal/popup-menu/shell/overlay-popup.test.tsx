import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { DomLayer } from '../layer/use-layer.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot, useOverlayLayer } from './overlay-root.js'

// The popup's content nests in its layer (`LayerContext`): a popover inside
// it, with no trigger of its own to nest it, nests there

const layers: Record<string, DomLayer> = {}

function ReadLayer(props: { name: string }) {
  layers[props.name] = useOverlayLayer().layer
  return null
}

function Popover(props: { name: string; children?: React.ReactNode }) {
  return (
    <OverlayRoot defaultOpen>
      <ReadLayer name={props.name} />
      <OverlayPortal>
        <OverlayPositioner>
          <OverlayPopup>
            <button type="button">{props.name}</button>
            {props.children}
          </OverlayPopup>
        </OverlayPositioner>
      </OverlayPortal>
    </OverlayRoot>
  )
}

it('nests a popover inside it with no trigger of its own in its layer', () => {
  render(
    <Popover name="outer">
      <Popover name="inner" />
    </Popover>,
  )
  expect(layers.outer?.getSnapshot().open).toBe(true)
  expect(layers.inner?.getSnapshot().open).toBe(true)
  expect(layers.inner?.parent).toBe(layers.outer)
})
