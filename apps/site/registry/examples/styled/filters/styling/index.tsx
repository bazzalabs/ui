'use client'

import { useDataTableFilters } from '@bazza-ui/filters'
import { Filter } from '@/registry/ui/filter'
import { issueColumns } from '../columns'
import { issues } from '../data'

export default function RoundBar() {
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: issueColumns,
    entityName: 'Issue',
    defaultFilters: [
      {
        columnId: 'status',
        type: 'option',
        operator: 'is any of',
        values: ['todo', 'in-progress'],
      },
      {
        columnId: 'labels',
        type: 'multiOption',
        operator: 'include',
        values: ['bug'],
      },
    ],
  })

  return (
    <Filter.Provider {...bar}>
      <Filter.Root>
        <div className="flex flex-1 flex-wrap gap-2">
          <Filter.Menu />
          <Filter.List>
            {({ filter, column }) => (
              // focus-start
              <Filter.Item
                filter={filter}
                column={column}
                className="divide-x-0 rounded-full bg-muted px-1 shadow-none data-[column-type=multiOption]:border-dashed"
              >
                <Filter.Subject />
                <Filter.Operator />
                <Filter.Value />
                <Filter.Remove className="rounded-full" />
              </Filter.Item>
              // focus-end
            )}
          </Filter.List>
        </div>
        <Filter.Actions variant="ghost" />
      </Filter.Root>
    </Filter.Provider>
  )
}
