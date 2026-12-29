'use client'

import { useDataTableFilters } from '@bazza-ui/filters'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { FilterBar } from '../filter-bar'
import styles from '../page.module.css'

export default function Operators() {
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: issueColumns,
    // focus-start
    defaultFilters: [
      {
        columnId: 'status',
        type: 'option',
        operator: 'is',
        values: ['todo'],
      },
    ],
    // focus-end
    entityName: 'Issue',
  })

  return (
    <div className={styles.Page}>
      <FilterBar {...bar} />
      <ul className={styles.Log}>
        {bar.filters.map(({ columnId, operator, values }) => (
          <li key={columnId}>
            {columnId} <strong>{operator}</strong> {JSON.stringify(values)}
          </li>
        ))}
      </ul>
    </div>
  )
}
