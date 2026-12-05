import * as React from 'react'
import { CommandKFixture } from '../../fixtures/command-k.js'
import {
  type CommandKOpener,
  firstPageRows,
  WATCH_PAGE,
} from '../../fixtures/command-k-items.js'
import { commandKData } from '../../fixtures/data.js'
import { defineTarget } from '../target.js'

function Interactive({ data }: { data: ReturnType<typeof commandKData> }) {
  const [opener] = React.useState<CommandKOpener>(() => ({ current: null }))
  return (
    <>
      {/* As a chat's row menu's Watch… (`openCommandMenuOn`). */}
      <button
        type="button"
        data-bench="open-on"
        onClick={() => opener.current?.(WATCH_PAGE)}
      >
        Watch…
      </button>
      <CommandKFixture data={data} opener={opener} />
    </>
  )
}

defineTarget({
  prepare: commandKData,
  // Only one menu on the page binds ⌘K; the rest open from their trigger.
  Closed: ({ data }) => <CommandKFixture data={data} hotkey={false} trigger />,
  Interactive,
  info: (data) => ({ rows: firstPageRows(data) }),
})
