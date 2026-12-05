import * as React from 'react'
import { CmdkFixture } from '../../fixtures/cmdk.js'
import {
  type CmdkOpener,
  firstPageRows,
  WATCH_PAGE,
} from '../../fixtures/cmdk-items.js'
import { cmdkData } from '../../fixtures/data.js'
import { defineTarget } from '../target.js'

function Interactive({ data }: { data: ReturnType<typeof cmdkData> }) {
  const [opener] = React.useState<CmdkOpener>(() => ({ current: null }))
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
      <CmdkFixture data={data} opener={opener} />
    </>
  )
}

defineTarget({
  prepare: cmdkData,
  // Only one menu on the page binds ⌘K; the rest open from their trigger.
  Closed: ({ data }) => <CmdkFixture data={data} hotkey={false} trigger />,
  Interactive,
  info: (data) => ({ rows: firstPageRows(data) }),
})
