'use client'

import { filterData, useDataTableFilters } from '@bazza-ui/filters'
import { Button } from '@/components/ui/button'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { FilterBar } from '../filter-bar'
import { IssueTable } from '../issue-table'

export default function Shortcuts() {
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: issueColumns,
    entityName: 'Issue',
  })
  const shown = filterData(issues, bar.filters)

  // focus-start
  function showMyOpenIssues() {
    const assignee = bar.columns.find(({ id }) => id === 'assignee')
    const status = bar.columns.find(({ id }) => id === 'status')
    if (!assignee || !status) return
    bar.actions.batch((actions) => {
      actions.removeAllFilters()
      actions.setFilterValue(assignee, ['maya'])
      actions.setFilterValue(status, ['todo', 'in-progress'])
    })
  }
  // focus-end

  return (
    <div className="w-full space-y-4 self-start">
      <Button variant="outline" size="sm" onClick={showMyOpenIssues}>
        Maya’s open issues
      </Button>
      <FilterBar {...bar} />
      <IssueTable issues={shown} />
    </div>
  )
}
