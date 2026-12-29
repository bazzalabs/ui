'use client'

import { useDataTableFilters } from '@bazza-ui/filters'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { FilterBar } from '../filter-bar'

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
    <div className="w-full space-y-4 self-start">
      <FilterBar {...bar} />
      <ul className="space-y-1 font-mono text-xs">
        {bar.filters.map(({ columnId, operator, values }) => (
          <li key={columnId}>
            {columnId} <strong>{operator}</strong> {JSON.stringify(values)}
          </li>
        ))}
      </ul>
    </div>
  )
}
