'use client'

import { filterData, useDataTableFilters } from '@bazza-ui/filters'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { FilterBar } from '../filter-bar'
import { IssueTable } from '../issue-table'

export default function Issues() {
  // focus-start
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: issueColumns,
    entityName: 'Issue',
  })
  const shown = filterData(issues, bar.filters)

  return (
    <div className="w-full space-y-4 self-start">
      <FilterBar {...bar} />
      <IssueTable issues={shown} />
    </div>
  )
  // focus-end
}
