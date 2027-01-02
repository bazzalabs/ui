'use client'

import { type FiltersState, useDataTableFilters } from '@bazza-ui/filters'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { issueColumns } from '../columns'
import { FilterBar } from '../filter-bar'
import { IssueTable } from '../issue-table'
import styles from '../page.module.css'
import { fetchChoices, fetchIssues } from './server'

const none: [] = []
const noChoices = {
  options: { status: [], assignee: [], labels: [] },
  counts: { status: new Map(), assignee: new Map(), labels: new Map() },
}

export default function Issues() {
  // focus-start
  const [filters, setFilters] = useState<FiltersState>([])
  const { data: choices = noChoices } = useQuery({
    queryKey: ['choices'],
    queryFn: fetchChoices,
  })
  const issues = useQuery({
    queryKey: ['issues', filters],
    queryFn: () => fetchIssues(filters),
    placeholderData: keepPreviousData,
  })

  const bar = useDataTableFilters({
    strategy: 'server',
    data: issues.data ?? none,
    columnsConfig: issueColumns,
    options: choices.options,
    faceted: choices.counts,
    filters,
    onFiltersChange: setFilters,
    entityName: 'Issue',
  })
  // focus-end

  return (
    <div className={styles.Page}>
      <FilterBar {...bar} />
      {issues.data ? (
        <div className={issues.isFetching ? styles.Stale : undefined}>
          <IssueTable issues={issues.data} />
        </div>
      ) : (
        <p className={styles.Note}>Loading issues…</p>
      )}
    </div>
  )
}
