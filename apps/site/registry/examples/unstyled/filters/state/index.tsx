'use client'

import {
  type FiltersState,
  filterData,
  useDataTableFilters,
} from '@bazza-ui/filters'
import { useState } from 'react'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { FilterBar } from '../filter-bar'
import { IssueTable } from '../issue-table'
import styles from '../page.module.css'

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
    <div className={styles.Page}>
      <div className={styles.Buttons}>
        <button
          type="button"
          className={styles.Button}
          onClick={() => setFilters(saved)}
        >
          Open saved view
        </button>
        <button
          type="button"
          className={styles.Button}
          onClick={() => setSaved(filters)}
        >
          Save this view
        </button>
      </div>
      <FilterBar {...bar} />
      <IssueTable issues={filterData(issues, filters)} />
    </div>
  )
}
