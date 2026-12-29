'use client'

import {
  type FiltersState,
  filterData,
  useDataTableFilters,
} from '@bazza-ui/filters'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { FilterBar } from '../filter-bar'
import { IssueTable } from '../issue-table'

const bugs: FiltersState = [
  {
    columnId: 'labels',
    type: 'multiOption',
    operator: 'include',
    values: ['bug'],
  },
]

export default function SavedView() {
  // focus-start
  const [filters, setFilters] = useState<FiltersState>([])
  const [saved, setSaved] = useState(bugs)

  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: issueColumns,
    entityName: 'Issue',
    filters,
    onFiltersChange: setFilters,
  })
  // focus-end

  return (
    <div className="w-full space-y-4 self-start">
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setFilters(saved)}>
          Open saved view
        </Button>
        <Button variant="outline" size="sm" onClick={() => setSaved(filters)}>
          Save this view
        </Button>
      </div>
      <FilterBar {...bar} />
      <IssueTable issues={filterData(issues, filters)} />
    </div>
  )
}
