// @vitest-environment node
import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { LayerContext, useLayer } from './use-layer.js'

function Popup(props: { open: boolean }) {
  const popupRef = React.useRef<HTMLDivElement>(null)
  const { layer, popupProps, triggerProps } = useLayer({
    open: props.open,
    contains: () => false,
    getPopup: () => popupRef.current,
    onDismiss: () => 'applied',
  })
  return (
    <LayerContext.Provider value={layer}>
      <button type="button" {...triggerProps}>
        Open
      </button>
      {props.open && <div ref={popupRef} role="dialog" {...popupProps} />}
    </LayerContext.Provider>
  )
}

it('renders on the server, where there is no document, closed and open', () => {
  expect(typeof document).toBe('undefined')

  expect(renderToString(<Popup open={false} />)).toContain('Open')
  expect(renderToString(<Popup open />)).toContain('role="dialog"')
})
