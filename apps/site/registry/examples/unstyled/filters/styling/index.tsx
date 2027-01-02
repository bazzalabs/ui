'use client'

import { useDataTableFilters } from '@bazza-ui/filters'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { Filter } from '../filter'
import styles from './index.module.css'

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
        <Filter.Menu />
        <Filter.List>
          {({ filter, column }) => (
            // focus-start
            <Filter.Item
              filter={filter}
              column={column}
              className={styles.Item}
            >
              <Filter.Subject />
              <Filter.Operator />
              <Filter.Value />
              <Filter.Remove className={styles.Remove} />
            </Filter.Item>
            // focus-end
          )}
        </Filter.List>
        <Filter.Actions className={styles.Actions} />
      </Filter.Root>
    </Filter.Provider>
  )
}
