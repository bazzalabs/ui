'use client'

import { filterData, useDataTableFilters } from '@bazza-ui/filters'
import { Filter } from '@/registry/ui/filter/dropdown-menu'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { IssueTable } from '../issue-table'

/** This version does nothing for a yes/no column, so it goes without. */
const columns = issueColumns.filter(({ type }) => type !== 'boolean')

export default function Issues() {
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: columns,
  })
  const shown = filterData(issues, bar.filters)

  return (
    <div className="w-full space-y-4 self-start">
      {/* focus-start */}
      <Filter.Provider {...bar}>
        <Filter.Root>
          <div className="flex flex-1 flex-wrap gap-2">
            <Filter.Menu />
            <Filter.List>
              {({ filter, column }) => (
                <Filter.Item filter={filter} column={column}>
                  <Filter.Subject />
                  <Filter.Operator />
                  <Filter.Value />
                  <Filter.Remove />
                </Filter.Item>
              )}
            </Filter.List>
          </div>
          <Filter.Actions />
        </Filter.Root>
      </Filter.Provider>
      {/* focus-end */}
      <IssueTable issues={shown} />
    </div>
  )
}
