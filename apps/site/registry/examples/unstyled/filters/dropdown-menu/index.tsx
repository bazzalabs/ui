'use client'

import { filterData, useDataTableFilters } from '@bazza-ui/filters'
import { issueColumns } from '../columns'
import { issues } from '../data'
import { Filter } from '../filter'
import { IssueTable } from '../issue-table'
import styles from '../page.module.css'

export default function Issues() {
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: issueColumns,
    entityName: 'Issue',
  })
  const shown = filterData(issues, bar.filters)

  return (
    <div className={styles.Page}>
      {/* focus-start */}
      <Filter.Provider {...bar}>
        <Filter.Root>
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
          <Filter.Actions />
        </Filter.Root>
      </Filter.Provider>
      {/* focus-end */}
      <IssueTable issues={shown} />
    </div>
  )
}
