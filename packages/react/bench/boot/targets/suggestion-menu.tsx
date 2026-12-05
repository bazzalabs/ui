import * as React from 'react'
import { SuggestionMenu } from '../../../src/suggestion-menu/index.js'
import { FAMILY_ROWS } from '../../fixtures/data.js'
import { defineTarget, rowLabels } from '../target.js'

// The typical menu of `bench/size/apps/suggestion-menu.tsx`, with its size's rows.
function Menu({ rows }: { rows: readonly string[] }) {
  const [handle] = React.useState(() => SuggestionMenu.createHandle())
  const ref = SuggestionMenu.useTextTrigger(handle, {
    triggers: [{ char: '@' }],
  })
  return (
    <>
      <textarea ref={ref} aria-label="Message" className="host" />
      <SuggestionMenu.Root handle={handle}>
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup className="popup">
              <SuggestionMenu.Surface>
                <SuggestionMenu.List className="list scroll">
                  {rows.map((label) => (
                    <SuggestionMenu.Item
                      key={label}
                      value={label}
                      className="row"
                    >
                      {label}
                    </SuggestionMenu.Item>
                  ))}
                </SuggestionMenu.List>
              </SuggestionMenu.Surface>
            </SuggestionMenu.Popup>
          </SuggestionMenu.Positioner>
        </SuggestionMenu.Portal>
      </SuggestionMenu.Root>
    </>
  )
}

defineTarget({
  prepare: (size) => rowLabels(FAMILY_ROWS[size]),
  Closed: ({ data }) => <Menu rows={data} />,
  Interactive: ({ data }) => <Menu rows={data} />,
})
