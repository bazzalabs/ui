'use client'

import {
  createColumnConfigHelper,
  useDataTableFilters,
} from '@bazza-ui/filters'
import { type Issue, issues, labels, statuses } from '../data'
import { FilterBar } from '../filter-bar'

const column = createColumnConfigHelper<Issue>()

const columns = [
  // focus-start
  column
    .text()
    .id('title')
    .displayName('Text: title')
    .accessor((issue) => issue.title)
    .build(),
  column
    .number()
    .id('estimate')
    .displayName('Number: estimate')
    .accessor((issue) => issue.estimate)
    .build(),
  // focus-end
  column
    .date()
    .id('dueDate')
    .displayName('Date: due date')
    .accessor((issue) => issue.dueDate)
    .build(),
  column
    .boolean()
    .id('isBlocked')
    .displayName('Boolean: blocked')
    .toggledStateName('blocked')
    .accessor((issue) => issue.isBlocked)
    .build(),
  // focus-start
  column
    .option()
    .id('status')
    .displayName('Option: status')
    .accessor((issue) => issue.status)
    .options(statuses)
    .build(),
  // focus-end
  column
    .multiOption()
    .id('labels')
    .displayName('Multi-option: labels')
    .accessor((issue) => issue.labels)
    .options(labels)
    .build(),
]

export default function ColumnTypes() {
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: columns,
    entityName: 'Issue',
  })

  return <FilterBar {...bar} />
}
